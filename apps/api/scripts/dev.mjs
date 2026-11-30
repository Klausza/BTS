// tsc em modo watch + node --watch: o Nest precisa de emitDecoratorMetadata, que o esbuild/tsx não gera.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';

const tsc = spawn('npx', ['tsc', '-w', '-p', 'tsconfig.json', '--preserveWatchOutput'], { stdio: 'inherit', shell: true });

const waitBuild = setInterval(() => {
  if (!existsSync('dist/main.js')) return;
  clearInterval(waitBuild);
  spawn('node', ['--enable-source-maps', '--watch', 'dist/main.js'], { stdio: 'inherit', shell: true });
}, 500);

process.on('SIGINT', () => {
  tsc.kill();
  process.exit(0);
});
