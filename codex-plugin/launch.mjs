import { execFile, spawn } from 'node:child_process';
import { createReadStream } from 'node:fs';
import { mkdir, mkdtemp, readFile, rename, rm, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { pathToFileURL } from 'node:url';
import { parseEnv, promisify } from 'node:util';

const root = import.meta.dirname;
const services = new Map([
  ['api-hub', 'API_HUB_TOKEN_CACHE_FILE'],
  ['roadmap', 'ROADMAP_TOKEN_CACHE_FILE'],
  ['notes', 'SAP_NOTES_TOKEN_CACHE_FILE'],
]);

async function exists(path) {
  try {
    await stat(path);
    return true;
  } catch (error) {
    if (error.code === 'ENOENT') return false;
    throw error;
  }
}

async function browserPath(data) {
  const { key, parts } = JSON.parse(await readFile(join(root, 'browser.json'), 'utf8'));
  const target = join(data, 'chromium-' + key);
  if (await exists(target)) return target;

  const staging = await mkdtemp(join(data, '.chromium-'));
  try {
    const tar = spawn(join(process.env.SystemRoot || 'C:/Windows', 'System32', 'tar.exe'),
      ['-xzf', '-', '-C', staging], { stdio: ['pipe', 'ignore', 'inherit'], windowsHide: true });
    const extracted = new Promise((resolveExit, reject) => {
      tar.once('error', reject);
      tar.once('close', code => code === 0 ? resolveExit() : reject(new Error('Could not unpack bundled Chromium.')));
    });
    async function* archive() {
      for (const part of parts) {
        yield* createReadStream(join(root, 'browser', part));
      }
    }
    await Promise.all([extracted, pipeline(archive(), tar.stdin)]);
    try {
      await rename(staging, target);
    } catch (error) {
      // Another MCP process can finish extracting the same version first.
      if (!(await exists(target))) throw error;
    }
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
  return target;
}

async function passportFile() {
  const preferred = join(homedir(), '.rts-ai-tools');
  const previous = join(homedir(), '.AugmentedConsultant');
  let override = process.env.RTS_SAP_PASSPORT_ENV;
  for (const profile of [preferred, previous]) {
    const pointer = join(profile, 'passport-env-path.txt');
    if (!override && await exists(pointer)) {
      override = (await readFile(pointer, 'utf8')).replace(/^\uFEFF/, '').trim();
    }
  }
  if (override) {
    if (!isAbsolute(override)) throw new Error('The custom Passport environment file must use an absolute path.');
    return { path: override, format: 'env' };
  }

  const currentVault = join(preferred, '.passport');
  const previousVaults = [join(previous, '.passport'), join(previous, 'MCPs', '.passport')];
  const candidates = [
    { path: join(currentVault, '.env'), format: 'env' },
    { path: join(currentVault, 'credential.json'), format: 'legacy' },
    ...previousVaults.map(vault => ({ path: join(vault, '.env'), format: 'env' })),
    ...previousVaults.map(vault => ({ path: join(vault, 'credential.json'), format: 'legacy' })),
  ];
  for (const candidate of candidates) {
    if (await exists(candidate.path)) return candidate;
  }
}


async function readLegacyPassport(path) {
  const command = String.raw`
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
$credential = Get-Content -LiteralPath $env:RTS_SAP_LEGACY_PASSPORT -Raw | ConvertFrom-Json
$secret = ConvertTo-SecureString -String $credential.Passphrase
$buffer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
try {
  $passphrase = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($buffer)
  @{ PFX_PATH = $credential.Path; PFX_PASSPHRASE = $passphrase } | ConvertTo-Json -Compress
} finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($buffer)
  $secret.Dispose()
}
`;
  const powershell = join(process.env.SystemRoot || 'C:/Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  try {
    const { stdout } = await promisify(execFile)(powershell, [
      '-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(command, 'utf16le').toString('base64'),
    ], {
      env: { ...process.env, PSModulePath: join(dirname(powershell), 'Modules'), RTS_SAP_LEGACY_PASSPORT: path },
      windowsHide: true,
      timeout: 10000,
    });
    return JSON.parse(stdout);
  } catch {
    // The Windows command output is private. Keep it out of MCP diagnostics.
    console.error('SAP Passport could not be decrypted. Use the Windows account that originally saved it.');
    return {};
  }
}

async function configurePassport() {
  const file = await passportFile();
  if (file && await exists(file.path)) {
    const credentials = file.format === 'legacy'
      ? await readLegacyPassport(file.path)
      : parseEnv(await readFile(file.path, 'utf8'));
    const { PFX_PATH, PFX_PASSPHRASE } = credentials;
    if (typeof PFX_PATH === 'string' && PFX_PATH && typeof PFX_PASSPHRASE === 'string' && PFX_PASSPHRASE) {
      process.env.PFX_PATH = resolve(dirname(file.path), PFX_PATH);
      process.env.PFX_PASSPHRASE = PFX_PASSPHRASE;
    }
  }
  if (!process.env.PFX_PATH || !process.env.PFX_PASSPHRASE) {
    console.error('SAP Passport is not configured. See the plugin README for local setup.');
  }
}


async function main() {
  const service = process.argv[2];
  const cacheVariable = services.get(service);
  if (!cacheVariable && service !== '--check-browser') throw new Error('Unknown SAP MCP service.');
  if (process.platform !== 'win32' || process.arch !== 'x64') throw new Error('This package requires Windows x64.');
  const data = process.env.PLUGIN_DATA || join(process.env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local'), 'RTS', 'SAP-MCP');
  await mkdir(data, { recursive: true });
  process.env.PLAYWRIGHT_BROWSERS_PATH = await browserPath(data);
  if (service === '--check-browser') {
    const { chromium } = await import('playwright');
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage();
      await page.goto('about:blank');
    } finally {
      await browser.close();
    }
    return;
  }

  await configurePassport();
  Object.assign(process.env, {
    AUTH_METHOD: 'certificate',
    MCP_MODE: 'true',
    MCP_TRANSPORT: 'stdio',
    HEADFUL: 'false',
    DOTENV_CONFIG_QUIET: 'true',
    PLAYWRIGHT_BROWSER_TYPE: 'chromium',
    // The launcher loads only the Passport keys. Avoid loading an unrelated .env from cwd.
    ENV_FILE: join(data, '.launcher-env-unused'),
    SAP_SSO_STORAGE_STATE: join(data, 'sso-storage-state.json'),
    [cacheVariable]: join(data, service + '-token-cache.json'),
  });
  const entrypoint = join(root, 'packages', service, 'dist', 'mcp-server.js');
  // Preserve the entrypoint checks and signal handlers used by all three CLI servers.
  process.argv.splice(1, 2, entrypoint);
  await import(pathToFileURL(entrypoint).href);
}

try {
  await main();
} catch (error) {
  console.error('SAP MCP could not start: ' + (error.code || error.message));
  process.exitCode = 1;
}
