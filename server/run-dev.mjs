import { spawn } from 'node:child_process';

const server = spawn(process.execPath, ['--no-warnings', 'node_modules/tsx/dist/cli.mjs', 'watch', 'server/index.ts'], {
  stdio: 'inherit',
  shell: false,
});

const client = spawn(process.execPath, ['node_modules/vite/bin/vite.js'], {
  stdio: 'inherit',
  shell: false,
});

function shutdown() {
  server.kill();
  client.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
