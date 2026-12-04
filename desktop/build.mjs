import { spawnSync } from 'node:child_process';
import { rmSync } from 'node:fs';

const commands = [
  ['node_modules/prisma/build/index.js', 'generate'],
  ['node_modules/typescript/bin/tsc', '-b'],
  ['node_modules/vite/bin/vite.js', 'build'],
  ['node_modules/typescript/bin/tsc', '-p', 'desktop/tsconfig.server.json'],
];
rmSync('dist/server', { recursive: true, force: true });
for (const args of commands) {
  const result = spawnSync(process.execPath, args, {
    stdio: 'inherit',
    env: { ...process.env, VITE_API_URL: '/api' },
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
