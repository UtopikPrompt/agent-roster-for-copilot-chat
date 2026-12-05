'use strict';
// Runs inside the VS Code extension host and writes observations to ARO_HOST_CHECK_OUT; prompt and response text is never read.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vscode = require('vscode');

const ARO_ID = 'UtopikPrompt.agent-roster-for-copilot-chat';
const TOOL_NAMES = ['aroGetModelRecommendations', 'aroRecordModelOutcome', 'aroGetSkillProcedure'];
const PROMPT_KEYS = ['prompt', 'response', 'content'];
const ADVISE = { activity: 'advise', domain: 'coding', difficulty: 'simple' };

const checks = [];
const record = (name, status, detail) => checks.push({ name, status, detail: detail ?? null });

async function invokeJson(name, input) {
    const result = await vscode.lm.invokeTool(name, { input });
    const text = result.content.filter(part => 'value' in part).map(part => part.value).join('');
    return JSON.parse(text);
}

async function invokeExpectError(name, input) {
    try {
        await invokeJson(name, input);
        return null;
    } catch (error) {
        return error.message;
    }
}

async function checkCopilot() {
    const copilot = vscode.extensions.getExtension('GitHub.copilot-chat');
    record('copilot-chat-installed', copilot ? 'pass' : 'blocked', copilot ? copilot.packageJSON.version : 'absent');
    if (copilot) {
        await copilot.activate().then(
            () => record('copilot-chat-activated', 'pass'),
            error => record('copilot-chat-activated', 'fail', error.message)
        );
    }
    const session = await vscode.authentication.getSession('github', ['user:email'], { silent: true }).then(value => value, () => undefined);
    record('github-session-present', session ? 'pass' : 'blocked', session ? 'signed-in' : 'no silent session; not prompted');
    const models = await vscode.lm.selectChatModels();
    const vendors = [...new Set(models.map(model => model.vendor))].sort();
    record('chat-models-available', models.length ? 'pass' : 'blocked', { count: models.length, vendors });
    return vendors;
}

async function checkAro(vendors) {
    const aro = vscode.extensions.getExtension(ARO_ID);
    record('aro-extension-present', aro ? 'pass' : 'fail', aro ? aro.packageJSON.version : 'absent');
    if (!aro) return;
    const activated = await aro.activate().then(() => null, error => error.message);
    record('aro-extension-activated', activated ? 'blocked' : 'pass', activated ?? { isActive: aro.isActive });
    if (activated) return;

    const baseline = await invokeJson('aroGetModelRecommendations', ADVISE);
    const leaked = PROMPT_KEYS.filter(key => key in baseline);
    const shapeOk = typeof baseline.callId === 'string' && Array.isArray(baseline.candidates) && leaked.length === 0;
    record('recommend-shape', shapeOk ? 'pass' : 'fail', { keys: Object.keys(baseline), leaked });
    record('recommend-scope-default', 'info', {
        modelScope: baseline.modelScope ?? null,
        eligibleCount: baseline.eligibleCount ?? null,
        recommendedModelId: baseline.recommendedModelId ?? null,
        localCandidates: baseline.candidates.filter(candidate => candidate.kind === 'local').length
    });

    if (vendors.length && vendors.length <= 20) {
        const none = await invokeJson('aroGetModelRecommendations', { ...ADVISE, excludedProviders: vendors });
        const pass = none.recommendedModelId === null && none.candidates.length === 0;
        record('provider-exclusion-all', pass ? 'pass' : 'fail', { excludedProviders: vendors, candidates: none.candidates.length });
    } else {
        record('provider-exclusion-all', 'blocked', 'no chat models in this host');
    }

    const top = baseline.candidates[0];
    if (top) {
        const excluded = await invokeJson('aroGetModelRecommendations', { ...ADVISE, excludedModels: [{ id: top.id, vendor: top.vendor }] });
        const stillPresent = excluded.candidates.some(candidate => candidate.id === top.id && candidate.vendor === top.vendor);
        record('model-exclusion-exact', stillPresent ? 'fail' : 'pass', { excluded: `${top.vendor}/${top.id}`, nextRecommendedModelId: excluded.recommendedModelId ?? null });
    } else {
        record('model-exclusion-exact', 'blocked', 'no candidates in this host');
    }

    const outcome = await invokeJson('aroRecordModelOutcome', {
        ...ADVISE, modelId: 'host-check-model', callId: baseline.callId, outcome: 'success', evidenceCode: 'acceptance_passed'
    });
    record('record-verified-outcome', outcome.stored === true ? 'pass' : 'fail', { samples: outcome.samples });
    const rejected = await invokeExpectError('aroRecordModelOutcome', { ...ADVISE, modelId: 'host-check-model', outcome: 'failure' });
    record('record-requires-evidence', rejected ? 'pass' : 'fail', rejected ?? 'accepted without evidenceCode');
}

async function checkTools() {
    const names = vscode.lm.tools.map(tool => tool.name);
    const missing = TOOL_NAMES.filter(name => !names.includes(name));
    record('aro-tools-registered', missing.length ? 'fail' : 'pass', { missing });
}

async function run(_testsRoot, done) {
    const output = process.env.ARO_HOST_CHECK_OUT || path.join(os.tmpdir(), 'aro-host-check.json');
    let failure = null;
    try {
        const vendors = await checkCopilot();
        await checkTools();
        await checkAro(vendors);
    } catch (error) {
        failure = error;
        record('harness', 'fail', error.message);
    } finally {
        fs.writeFileSync(output, JSON.stringify({ vscodeVersion: vscode.version, checks }, null, 2));
        if (done) done(failure);
    }
}

module.exports = { run };
