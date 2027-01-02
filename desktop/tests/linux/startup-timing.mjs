// Measures a packaged SC from launch to READY and from a show request to visible panel content.
// Run it in the isolated session that tests/README.md describes.
import assert from 'node:assert/strict';
import { execFile, execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, readdirSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createConnection } from 'node:net';
import { cpus, loadavg, release, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { createInterface } from 'node:readline';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { parseArgs, promisify } from 'node:util';
import { _electron as electron, expect } from '@playwright/test';

const { values: options } = parseArgs({ options: {
  samples: { type: 'string', default: '10' },
  // Drop SC's own files from the page cache before each launch.
  cold: { type: 'boolean', default: false }
} });
const sampleCount = Number(options.samples);
assert.ok(Number.isInteger(sampleCount) && sampleCount > 0, '--samples needs a positive whole number');

const sampleTimeout = 20_000;
const executable = fileURLToPath(new URL('../../dist/linux-unpacked/io.github.ziyadin23.sc', import.meta.url));
const appDirectory = dirname(executable);
// Hyprland centers the 420×180 panel on the 1280×900 output. This area is inside the panel's border.
const textArea = { x: 440, y: 370, width: 400, height: 160 };
const capture = promisify(execFile);
// SC writes wall-clock times to its diagnostics log, so the script uses the same clock.
const now = () => performance.timeOrigin + performance.now();

const intervals = {
  processStarted: 'Launch to PROCESSSTARTED',
  ready: 'Launch to READY',
  mapped: 'Launch to mapped window',
  content: 'Launch to visible content',
  showMapped: 'Show request to mapped window',
  showContent: 'Show request to visible content'
};

function summarize(values) {
  const sorted = values.toSorted((first, second) => first - second);
  const quantile = fraction => {
    const position = (sorted.length - 1) * fraction;
    const low = Math.floor(position);
    return sorted[low] + (sorted[Math.ceil(position)] - sorted[low]) * (position - low);
  };
  return [quantile(0.5), sorted[0], sorted.at(-1), quantile(0.75) - quantile(0.25)].map(Math.round);
}

const appFiles = () => readdirSync(appDirectory, { recursive: true, withFileTypes: true })
  .filter(entry => entry.isFile()).map(entry => join(entry.parentPath, entry.name));

async function evictApp(files) {
  // The kernel keeps pages that a process still maps, so repeat until the last SC process is gone.
  await expect.poll(() => {
    for (const file of files) execFileSync('dd', ['if=' + file, 'iflag=nocache', 'count=0', 'status=none']);
    const resident = execFileSync('fincore', ['--bytes', '--noheadings', '--output', 'RES', ...files], { encoding: 'utf8' });
    return resident.trim().split(/\s+/).reduce((total, bytes) => total + Number(bytes), 0);
  }, { timeout: sampleTimeout, message: 'The page cache should hold no SC files' }).toBe(0);
}

async function stop(child) {
  if (child.exitCode !== null || child.signalCode !== null) return;
  const exited = once(child, 'exit');
  child.kill('SIGTERM');
  const deadline = setTimeout(() => child.kill('SIGKILL'), 10_000);
  await exited;
  clearTimeout(deadline);
}

assert.equal(process.platform, 'linux');
assert.ok(existsSync(executable), 'Package the unpacked application first');
assert.match(process.env.DBUS_SESSION_BUS_ADDRESS ?? '', /^unix:/);
assert.equal(process.env.WAYLAND_DISPLAY, undefined);
assert.equal(process.env.DISPLAY, undefined);
const links = execFileSync('ip', ['-br', 'link'], { encoding: 'utf8' }).trim().split('\n');
assert.ok(links.length === 1 && /^lo\s/.test(links[0]), 'Run in an isolated network namespace');

// Leave room for Hyprland's instance ID and socket name in the Unix socket path.
const runtime = await mkdtemp(join(tmpdir(), 'sc-time-'));
const env = {
  PATH: process.env.PATH,
  HOME: runtime,
  XDG_RUNTIME_DIR: runtime,
  XDG_CONFIG_HOME: join(runtime, 'config'),
  XDG_CACHE_HOME: join(runtime, 'cache'),
  XDG_DATA_HOME: join(runtime, 'data'),
  XDG_SESSION_TYPE: 'wayland',
  DBUS_SESSION_BUS_ADDRESS: process.env.DBUS_SESSION_BUS_ADDRESS,
  DBUS_SYSTEM_BUS_ADDRESS: 'unix:path=' + join(runtime, 'no-system-bus'),
  HYPRLAND_NO_SD_VARS: '1',
  NO_AT_BRIDGE: '1',
  GTK_USE_PORTAL: '0'
};
const children = [];
const start = (program, args, overrides, stdin = 'ignore') => {
  const child = spawn(program, args, { env: { ...env, ...overrides }, stdio: [stdin, 'ignore', 'ignore'] });
  children.push(child);
  return child;
};
const hypr = (...args) => JSON.parse(execFileSync('hyprctl', ['-j', ...args], { env, encoding: 'utf8' }));
let events;

async function startSession() {
  const config = join(runtime, 'hyprland.lua');
  await writeFile(config, [
    'hl.monitor({ output = "", mode = "1280x900@60", position = "0x0", scale = 1 })',
    'hl.config({ animations = { enabled = false }, general = { border_size = 0 }, xwayland = { enabled = false },',
    '  misc = { disable_hyprland_logo = true, disable_splash_rendering = true, background_color = 0xff000000 } })',
    'hl.window_rule({ match = { class = ".*" }, float = true })', ''
  ].join('\n'));
  start('kwin_wayland', ['--virtual', '--no-lockscreen', '--no-global-shortcuts', '--no-kactivities',
    '--socket', 'sc-parent', '--width', '1280', '--height', '900'], { QT_QPA_PLATFORM: 'offscreen' });
  await expect.poll(() => existsSync(join(runtime, 'sc-parent')), { timeout: 30_000 }).toBe(true);
  const compositor = start('Hyprland', ['--config', config], { WAYLAND_DISPLAY: 'sc-parent' });
  let instance;
  await expect.poll(() => {
    try { instance = hypr('instances').find(candidate => candidate.pid === compositor.pid); }
    catch { return false; }
    return !!instance;
  }, { timeout: 30_000 }).toBe(true);
  env.WAYLAND_DISPLAY = instance.wl_socket;
  env.HYPRLAND_INSTANCE_SIGNATURE = instance.instance;
  await expect.poll(() => {
    // The instance is listed before its control socket can answer requests.
    try { return hypr('monitors').length; }
    catch { return 0; }
  }, { timeout: 15_000 }).toBe(1);
  assert.equal(execFileSync('hyprctl', ['configerrors'], { env, encoding: 'utf8' }).trim(), '');

  const socket = createConnection(join(runtime, 'hypr', instance.instance, '.socket2.sock'));
  await once(socket, 'connect');
  events = createInterface({ input: socket });

  const keyring = join(runtime, 'keyring');
  const keyringArgs = ['--components=secrets', '--control-directory=' + keyring];
  start('gnome-keyring-daemon', ['--foreground', '--login', ...keyringArgs], {}, 'pipe').stdin.end('synthetic-passphrase');
  await expect.poll(() => existsSync(join(keyring, 'control'))).toBe(true);
  execFileSync('gnome-keyring-daemon', ['--start', ...keyringArgs], { env, timeout: 10_000, stdio: 'ignore' });
}

async function configureProfile() {
  const app = await electron.launch({ executablePath: executable, env, timeout: 60_000 });
  try {
    const panel = await app.firstWindow();
    const setup = app.windows().find(page => page !== panel) ?? await app.waitForEvent('window');
    await setup.getByTestId('setup-key').fill('synthetic-only');
    await setup.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(panel.getByTestId('answer-text')).toBeVisible();
  } finally { await app.close(); }
}

// Resolves with the time of the next compositor event of this kind. SC owns every window in the session.
function windowEvent(name, signal) {
  return new Promise((resolve, reject) => {
    const stopListening = () => { events.off('line', onLine); signal.removeEventListener('abort', onAbort); };
    const onLine = line => { if (line.startsWith(name + '>>')) { stopListening(); resolve(now()); } };
    const onAbort = () => { stopListening(); reject(new Error(`No ${name} event within ${sampleTimeout / 1000} seconds`)); };
    events.on('line', onLine);
    signal.addEventListener('abort', onAbort);
  });
}

async function visibleContent(signal) {
  const { x, y, width, height } = textArea;
  // SC can map an empty window before its first painted frame. The light panel text proves that content is visible.
  // Each capture waits for one output frame, so the result can be about one 60 Hz frame late.
  for (;;) {
    const { stdout } = await capture('grim', ['-g', `${x},${y} ${width}x${height}`, '-t', 'ppm', '-'], { env, signal, encoding: 'buffer' })
      .catch(error => { throw signal.aborted ? new Error(`No visible content within ${sampleTimeout / 1000} seconds`) : error; });
    const pixels = stdout.subarray(-3 * width * height);
    let light = 0;
    for (let green = 1; green < pixels.length; green += 3) if (pixels[green] > 150) light++;
    if (light >= 200) return now();
  }
}

async function appears(args, signal) {
  const opened = windowEvent('openwindow', signal);
  const started = now();
  const child = start(executable, args);
  try {
    const mapped = await opened;
    const content = await visibleContent(signal);
    return { child, started, mapped: mapped - started, content: content - started };
  } catch (error) {
    await stop(child);
    throw error;
  }
}

async function measure() {
  const signal = AbortSignal.timeout(sampleTimeout);
  const launch = await appears([], signal);
  try {
    const log = (await readFile(join(env.XDG_CONFIG_HOME, 'SC', 'diagnostics.log'), 'utf8')).trim().split('\n').map(line => JSON.parse(line));
    const logged = code => Date.parse(log.findLast(entry => entry.code === code).utc) - launch.started;
    // Linux shows the panel on every launch. Hide it, then ask for it again as a keyboard binding does.
    await delay(700);
    await Promise.all([windowEvent('closewindow', signal), once(start(executable, ['--action=visibility']), 'exit', { signal })]);
    await delay(700);
    const show = await appears(['--action=visibility'], signal);
    return { processStarted: logged('PROCESSSTARTED'), ready: logged('READY'), mapped: launch.mapped, content: launch.content,
      showMapped: show.mapped, showContent: show.content };
  } finally { await stop(launch.child); }
}

try {
  await startSession();
  await configureProfile();
  const files = appFiles();
  // Files from a new package can still wait for their first write to disk. The kernel cannot drop those pages.
  if (options.cold) execFileSync('sync', ['--file-system', executable]);
  const { version } = JSON.parse(await readFile(new URL('../../package.json', import.meta.url), 'utf8'));
  const { version: electronVersion } = JSON.parse(await readFile(new URL('../../node_modules/electron/package.json', import.meta.url), 'utf8'));
  console.log(JSON.stringify({ sc: version, electron: electronVersion, kernel: release(), processor: cpus()[0].model,
    hyprland: hypr('version').version, renderNodes: readdirSync('/dev/dri').filter(name => name.startsWith('renderD')),
    cache: options.cold ? 'cold' : 'warm', samples: sampleCount, loadBefore: loadavg() }));

  const passed = [];
  for (let index = 1; index <= sampleCount; index++) {
    const load = loadavg()[0];
    try {
      if (options.cold) await evictApp(files);
      else await delay(500);
      const sample = await measure();
      passed.push(sample);
      console.log(JSON.stringify({ sample: index, load, ...Object.fromEntries(Object.entries(sample).map(([name, value]) => [name, Math.round(value)])) }));
    } catch (error) {
      process.exitCode = 1;
      console.log(JSON.stringify({ sample: index, load, failed: error.message }));
    }
  }
  console.log(JSON.stringify({ passed: passed.length, failed: sampleCount - passed.length, loadAfter: loadavg() }));
  if (passed.length) {
    console.log('\n| Milliseconds | Median | Minimum | Maximum | Interquartile range |\n| --- | ---: | ---: | ---: | ---: |');
    for (const [name, title] of Object.entries(intervals)) console.log(`| ${title} | ${summarize(passed.map(sample => sample[name])).join(' | ')} |`);
  }
} finally {
  events?.close();
  for (const child of children.reverse()) await stop(child);
  await rm(runtime, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
process.exit();
