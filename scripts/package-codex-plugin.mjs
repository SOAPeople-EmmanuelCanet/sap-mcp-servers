import { existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { cp, lstat, mkdir, open, readFile, readdir, writeFile } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';

const [destination, browserArchive, nodeLicense, version] = process.argv.slice(2);
if (!destination || !browserArchive || !nodeLicense || !/^\d+\.\d+\.\d+$/.test(version ?? '')) {
  throw new Error('Usage: package-codex-plugin.mjs <new output directory> <browser tar.gz> <Node LICENSE> <plugin version>');
}
if (process.platform !== 'win32' || process.arch !== 'x64') {
  throw new Error('Build the Windows x64 plugin on a Windows x64 runner.');
}

const repo = resolve(import.meta.dirname, '..');
const out = resolve(destination);
const source = join(repo, 'codex');
await mkdir(out);
await cp(join(source, 'launch.mjs'), join(out, 'launch.mjs'));
await cp(join(source, 'README.md'), join(out, 'README.md'));
await cp(join(repo, 'LICENSE'), join(out, 'LICENSE'));
await mkdir(join(out, 'runtime'));
await cp(process.execPath, join(out, 'runtime', 'node.exe'));
await cp(nodeLicense, join(out, 'runtime', 'LICENSE'));

const packages = ['auth', 'api-hub', 'roadmap', 'notes'];
const workspaces = new Map();
const dependencies = join(repo, 'node_modules');
for (const name of packages) {
  const packageDir = join(repo, 'packages', name);
  const manifest = JSON.parse(await readFile(join(packageDir, 'package.json'), 'utf8'));
  const target = join(out, 'packages', name);
  workspaces.set(manifest.name, packageDir);
  await mkdir(target, { recursive: true });
  for (const entry of ['package.json', 'LICENSE', 'dist', 'node_modules']) {
    const path = join(packageDir, entry);
    if (entry === 'node_modules' && !existsSync(path)) continue;
    await cp(path, join(target, entry), { recursive: true, filter: includeDependency });
  }
}
// Copy production dependencies after npm prune. Workspace junctions do not survive a Git checkout.
await cp(dependencies, join(out, 'node_modules'), { recursive: true, filter: includeDependency });
const authName = '@marianfoo/sap-mcp-auth';
const authTarget = join(out, 'node_modules', authName);
await mkdir(dirname(authTarget), { recursive: true });
await cp(join(out, 'packages', 'auth'), authTarget, { recursive: true });

async function includeDependency(path) {
  if (['.bin', '.package-lock.json'].includes(basename(path))) return false;
  const entry = await lstat(path);
  if (!entry.isSymbolicLink()) return true;
  if ([...workspaces.keys()].some(name => join(dependencies, name) === path)) return false;
  throw new Error('Unexpected dependency link in the plugin: ' + path);
}

const hash = createHash('sha256');
const parts = [];
const partSize = 32 * 1024 * 1024;
const archive = await open(browserArchive);
await mkdir(join(out, 'browser'));
try {
  for await (const chunk of archive.createReadStream({ highWaterMark: partSize })) {
    const name = 'part-' + String(parts.length).padStart(3, '0');
    await writeFile(join(out, 'browser', name), chunk);
    hash.update(chunk);
    parts.push(name);
  }
} finally {
  await archive.close();
}
if (!parts.length) throw new Error('Chromium archive is empty.');

const mcpServers = Object.fromEntries(packages.slice(1).map(service => ['soa-sap-' + service, {
  type: 'stdio',
  command: './runtime/node.exe',
  args: ['${PLUGIN_ROOT}/launch.mjs', service],
  cwd: '${PLUGIN_ROOT}',
  env: { NODE_USE_SYSTEM_CA: '1' },
}]));
for (const [file, value] of Object.entries({
  'browser.json': { key: hash.digest('hex').slice(0, 24), parts },
  'mcp.json': { mcpServers },
  'plugin.json': {
    name: 'sap-mcp-servers',
    version,
    description: 'SAP API Hub, Road Map Explorer and SAP Notes for Windows x64 using a local SAP Passport.',
    license: 'Apache-2.0',
    extensions: { 'com.openai': { requires_local_executor: true, interface: { displayName: 'SAP MCP Servers' } } },
  },
})) {
  await writeFile(join(out, file), JSON.stringify(value, null, 2) + '\n');
}
