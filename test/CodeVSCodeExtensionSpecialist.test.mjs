import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { parseCustomization, root } from '../scripts/validate.mjs';

const name = 'CodeVSCodeExtensionSpecialist';

test('VS Code extension specialist is registered and routed without delegation', async () => {
    const { metadata, body } = parseCustomization(
        await readFile(path.join(root, `agents/${name}.agent.md`), 'utf8'),
        name
    );

    assert.equal(metadata.name, name);
    assert.deepEqual(metadata.tools, ['read', 'search', 'edit', 'execute', 'todo']);
    assert.deepEqual(metadata.agents, []);
    assert.equal(metadata['user-invocable'], false);
    assert.match(body, /activation, deactivation, disposables/);
    assert.match(body, /contribution points/);
    assert.match(body, /packaging/i);
    assert.match(body, /progressive-investigation\/SKILL\.md/);

    const manifest = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
    assert.ok(manifest.contributes.chatAgents.some(entry => entry.path === `./agents/${name}.agent.md`));

    const aro = parseCustomization(await readFile(path.join(root, 'agents/Aro.agent.md'), 'utf8'), 'Aro');
    assert.ok(aro.metadata.agents.includes(name));
    assert.match(aro.body, /VS Code extension implementation, review, debugging, packaging or testing \| CodeVSCodeExtensionSpecialist \| CodeDomainAdvisor/);

    const advisor = await readFile(path.join(root, 'agents/CodeDomainAdvisor.agent.md'), 'utf8');
    assert.match(advisor, /VS Code extension implementation[\s\S]*?-> `CodeVSCodeExtensionSpecialist`/);

    const docs = await readFile(path.join(root, 'docs/agents.md'), 'utf8');
    assert.match(docs, /\[CodeVSCodeExtensionSpecialist\]\(\.\.\/agents\/CodeVSCodeExtensionSpecialist\.agent\.md\)/);
});
