import { execFileSync } from 'node:child_process';
import { rmSync } from 'node:fs';

/** A fresh local D1, built from the real migrations, for each test file to copy. */
export default function setup(): void {
  rmSync('.wrangler/test', { recursive: true, force: true });
  execFileSync(
    'pnpm',
    [
      'exec',
      'wrangler',
      'd1',
      'migrations',
      'apply',
      'DB',
      '--local',
      '--env',
      'local',
      '--persist-to',
      '.wrangler/test/template',
    ],
    {
      env: { ...process.env, CI: 'true', WRANGLER_SEND_METRICS: 'false' },
      stdio: ['ignore', 'ignore', 'inherit'],
    },
  );
}
