import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const root = resolve(process.argv[2]);
const data = await mkdtemp(join(tmpdir(), 'sap-plugin-smoke-'));
const env = { ...process.env, PLUGIN_DATA: data, RTS_SAP_PASSPORT_ENV: join(data, 'missing.env') };
delete env.PFX_PATH;
delete env.PFX_PASSPHRASE;
try {
  const { mcpServers } = JSON.parse(await readFile(join(root, 'mcp.json'), 'utf8'));
  assert.equal(Object.keys(mcpServers).length, 3);
  const starts = await Promise.allSettled(Object.entries(mcpServers).map(async ([name, server]) => {
    const expand = value => value.replaceAll('${PLUGIN_ROOT}', root);
    const transport = new StdioClientTransport({
      command: resolve(root, server.command),
      args: server.args.map(expand),
      cwd: expand(server.cwd),
      env: { ...env, ...server.env },
      stderr: 'inherit',
    });
    const client = new Client({ name: 'codex-plugin-smoke', version: '1.0.0' });
    try {
      await client.connect(transport, { timeout: 10000 });
      const { tools } = await client.listTools(undefined, { timeout: 10000 });
      assert.ok(tools.length, name + ' returned no tools');
      console.log(name + ': ' + tools.length + ' tools');
    } finally {
      await client.close();
    }
  }));
  const failures = starts.filter(result => result.status === 'rejected');
  if (failures.length) throw new AggregateError(failures.map(result => result.reason), 'Packaged MCP startup failed.');
  execFileSync(join(root, 'runtime', 'node.exe'), [join(root, 'launch.mjs'), '--check-browser'],
    { env, cwd: data, stdio: 'inherit', timeout: 90000 });
  console.log('Packaged Chromium launched successfully.');
} finally {
  await rm(data, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
}
