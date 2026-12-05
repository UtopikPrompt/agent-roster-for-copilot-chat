#!/usr/bin/env node
// Launches an isolated VS Code instance (temporary profile and extensions) and runs scripts/extension-host/host-checks.cjs.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const hostTests = path.join(root, 'scripts', 'extension-host', 'host-checks.cjs');
const work = mkdtempSync(path.join(tmpdir(), 'aro-host-check-'));
const workspace = path.join(work, 'workspace');
const resultFile = path.join(work, 'result.json');
mkdirSync(workspace);

// The isolated profile has no extensions, and Aro cannot activate without its GitHub.copilot-chat dependency.
// Load the Copilot Chat bundled with this VS Code build as a development extension. Windows is auto-discovered
// through the commit reported by `code --version`; set ARO_HOST_CHECK_COPILOT_PATH to override.
function findBundledCopilot() {
    const override = process.env.ARO_HOST_CHECK_COPILOT_PATH;
    if (override) return existsSync(override) ? override : null;
    if (process.platform !== 'win32') return null;
    const probe = spawnSync('cmd.exe', ['/d', '/c', 'code --version'], { encoding: 'utf8' });
    const commit = probe.stdout?.split(/\r?\n/)[1]?.trim().slice(0, 10);
    const located = spawnSync('where.exe', ['code.cmd'], { encoding: 'utf8' }).stdout?.split(/\r?\n/)[0]?.trim();
    if (!commit || !located) return null;
    const candidate = path.join(path.dirname(located), '..', commit, 'resources', 'app', 'extensions', 'copilot');
    return existsSync(candidate) ? path.resolve(candidate) : null;
}
const copilotPath = findBundledCopilot();
if (!copilotPath) console.error('Bundled Copilot Chat not found; Aro cannot activate. Set ARO_HOST_CHECK_COPILOT_PATH to its folder.');

const args = [
    `--extensionDevelopmentPath=${root}`,
    ...(copilotPath ? [`--extensionDevelopmentPath=${copilotPath}`] : []),
    `--extensionTestsPath=${hostTests}`,
    `--user-data-dir=${path.join(work, 'user-data')}`,
    `--extensions-dir=${path.join(work, 'extensions')}`,
    '--skip-welcome', '--skip-release-notes', '--disable-workspace-trust',
    '--new-window', '--wait', workspace
];

// Windows resolves `code` to code.cmd, which must run through cmd.exe. Arguments are passed
// explicitly with quoting instead of `shell: true`, which concatenates them without escaping.
const [command, commandArgs, options] = process.platform === 'win32'
    ? ['cmd.exe', ['/d', '/s', '/c', `code ${args.map(arg => `"${arg}"`).join(' ')}`], { windowsVerbatimArguments: true }]
    : ['code', args, {}];

const child = spawn(command, commandArgs, {
    ...options,
    stdio: ['ignore', 'pipe', 'pipe'],
    timeout: 240_000,
    env: { ...process.env, ARO_HOST_CHECK_OUT: resultFile }
});
child.stdout.on('data', chunk => process.stdout.write(chunk));
child.stderr.on('data', chunk => process.stderr.write(chunk));

child.on('exit', code => {
    if (existsSync(resultFile)) {
        const report = JSON.parse(readFileSync(resultFile, 'utf8'));
        console.log(JSON.stringify(report, null, 2));
        if (report.checks.some(check => check.status === 'fail')) process.exitCode = 1;
        try {
            rmSync(work, { recursive: true, force: true });
        } catch {
            console.error(`Temporary profile left at ${work}; it may be locked until VS Code exits.`);
        }
        return;
    }

    console.error(`Extension host produced no result (exit code ${code}). VS Code may have refused to start (for example, a pending update) or the test runner did not run.`);
    console.error(`Diagnostics kept at ${work} (VS Code logs under user-data).`);
    process.exitCode = 1;
});
