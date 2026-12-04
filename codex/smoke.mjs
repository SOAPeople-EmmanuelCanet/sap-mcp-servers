import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const root = resolve(process.argv[2]);
const data = await mkdtemp(join(tmpdir(), 'sap-plugin-smoke-'));
const env = { ...process.env, PLUGIN_DATA: data, RTS_SAP_PASSPORT_ENV: join(data, 'missing.env') };
delete env.PFX_PATH;
delete env.PFX_PASSPHRASE;
try {
  const profile = join(data, 'legacy-profile');
  const vault = join(profile, '.AugmentedConsultant', 'MCPs', '.passport');
  await mkdir(vault, { recursive: true });
  const powershell = join(env.SystemRoot || 'C:/Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  const encrypted = execFileSync(powershell, ['-NoProfile', '-NonInteractive', '-Command',
    "ConvertFrom-SecureString (ConvertTo-SecureString 'synthetic-passphrase' -AsPlainText -Force)"],
    { encoding: 'utf8', env: { ...env, PSModulePath: join(dirname(powershell), 'Modules') } }).trim();
  await writeFile(join(vault, 'credential.json'), JSON.stringify({ Path: 'synthetic.pfx', Passphrase: encrypted }));
  const preferredProfile = join(data, 'current-profile');
  const preferredVault = join(preferredProfile, '.rts-ai-tools', '.passport');
  const previousVault = join(preferredProfile, '.AugmentedConsultant', 'MCPs', '.passport');
  await mkdir(preferredVault, { recursive: true });
  await mkdir(previousVault, { recursive: true });
  await writeFile(join(preferredVault, '.env'), 'PFX_PATH=synthetic.pfx\nPFX_PASSPHRASE=synthetic-passphrase\n');
  await writeFile(join(previousVault, '.env'), '# Incomplete older configuration\n');
  const { mcpServers } = JSON.parse(await readFile(join(root, 'mcp.json'), 'utf8'));
  assert.equal(Object.keys(mcpServers).length, 3);
  const starts = await Promise.allSettled(Object.entries(mcpServers).map(async ([name, server]) => {
    const expand = value => value.replaceAll('${PLUGIN_ROOT}', root);
    const legacy = name === 'soa-sap-notes';
    const current = name === 'soa-sap-api-hub';
    const userProfile = legacy ? profile : preferredProfile;
    const transport = new StdioClientTransport({
      command: resolve(root, server.command),
      args: server.args.map(expand),
      cwd: expand(server.cwd),
      env: { ...env, ...server.env, ...(legacy || current ? { USERPROFILE: userProfile, RTS_SAP_PASSPORT_ENV: '' } : {}) },
      stderr: legacy || current ? 'pipe' : 'inherit',
    });
    let diagnostic = '';
    transport.stderr?.on('data', chunk => {
      diagnostic += chunk.toString();
    });
    const client = new Client({ name: 'codex-plugin-smoke', version: '1.0.0' });
    try {
      await client.connect(transport, { timeout: 10000 });
      const { tools } = await client.listTools(undefined, { timeout: 10000 });
      if (legacy) assert.ok(diagnostic.includes('"hasCertificate":true'), 'SAP Notes did not load the synthetic legacy Passport.');
      if (current) assert.ok(!diagnostic.includes('No SAP auth credentials configured'), 'API Hub did not prefer the .rts-ai-tools Passport.');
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
