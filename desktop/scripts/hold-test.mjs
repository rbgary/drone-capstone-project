// A macOS-only local experiment. Never installs, publishes, or edits normal app data.
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const desktop = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const target = join(desktop, 'src-tauri/target/hold-test');
export const data = join(desktop, 'src-tauri/target/hold-test-data');
export const executable = join(target, 'release/bundle/macos/DroneDeck Hold Test.app/Contents/MacOS/desktop');

// Copy only plan data. Never copy sign-in, session history, outbox or credentials.
// New mission IDs prevent these experiments from reusing the original mission IDs.
export function preparePlans(source, destination) {
  const marker = join(destination, '.plans-prepared');
  if (existsSync(marker)) return;
  for (const folder of ['rooms', 'missions']) {
    const from = join(source, folder), to = join(destination, folder);
    mkdirSync(to, { recursive: true });
    if (!existsSync(from)) continue;
    for (const name of readdirSync(from).filter(n => n.endsWith('.json'))) {
      const plan = JSON.parse(readFileSync(join(from, name), 'utf8'));
      if (folder === 'missions') {
        plan.id = randomUUID();
        plan.name = `${plan.name} (2-second local test)`;
        plan.revision = 1;
        for (const point of plan.points) point.hold_s = 2;
      }
      const dest = join(to, `${plan.id}.json`);
      if (!existsSync(dest)) writeFileSync(dest, JSON.stringify(plan, null, 2) + '\n', { flag: 'wx' });
    }
  }
  writeFileSync(marker, 'Prepared independent copies of rooms and missions.\n');
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { cwd: desktop, stdio: 'inherit', ...options });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${command} failed (${result.status ?? result.signal})`);
}

function main(mode) {
  if (process.platform !== 'darwin') throw new Error('This isolated test launcher supports macOS.');
  if (mode === 'build') {
    const active = spawnSync('pgrep', ['-f', executable.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')]);
    if (active.status === 0) throw new Error('Quit DroneDeck Hold Test before rebuilding it.');
    if (active.error || active.status !== 1) throw new Error('Could not check whether the test app is running.');
    run('pnpm', ['tauri', 'build', '--config', 'src-tauri/tauri.hold-test.conf.json', '--bundles', 'app'], {
      env: { ...process.env, CARGO_TARGET_DIR: target },
    });
    console.log(`Built local test app: ${executable}\nThe installed app was not replaced.`);
  } else if (mode === 'run') {
    if (!existsSync(executable)) throw new Error('Run pnpm hold-test:build first.');
    const port = spawnSync('/usr/sbin/lsof', ['-nP', '-iTCP:8765', '-sTCP:LISTEN']);
    if (port.status === 0) throw new Error('Quit the normal app or existing agent first (port 8765 is in use).');
    if (port.error || port.status !== 1) throw new Error('Could not check the flight agent port.');
    preparePlans(join(homedir(), 'Library/Application Support/CropWatcher'), data);
    console.log(`Test data: ${data}\nSign in again. Review the copied mission and confirm each Hold is 2 s.`);
    // Direct execution passes this setting on to the sidecar. But since the rename the
    // agent reads DRONEDECK_DATA_DIR, so this name has no effect: it uses the normal folder.
    // The ordinary app must be quit first: both agents use the radio and port 8765.
    run(executable, [], { env: { ...process.env, CROPWATCHER_DATA_DIR: data } });
  } else {
    throw new Error('Use build or run.');
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try { main(process.argv[2]); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
