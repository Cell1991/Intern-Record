import { spawn } from 'node:child_process';

const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

const procs = [
  spawn(npmCmd, ['--prefix', '../intern-workshop/01-nodejs/02-online-shop-api', 'run', 'dev'], {
    stdio: 'inherit',
    shell: isWin,
  }),
  spawn(npmCmd, ['--prefix', '../intern-workshop/02-vue/03-online-shop-web', 'run', 'dev'], {
    stdio: 'inherit',
    shell: isWin,
  }),
];

function shutdown() {
  for (const p of procs) {
    if (!p.killed) p.kill();
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
