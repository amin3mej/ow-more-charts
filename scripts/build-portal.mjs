import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
const root = process.env.OW_PORTAL_ROOT;
if (!root) throw new Error('Set OW_PORTAL_ROOT to the patched Open Wearables 0.11.0 source root.');
const result = spawnSync(process.env.BUN_BIN || 'bun', ['run', 'build'], {
  cwd: resolve(root, 'frontend'), stdio: 'inherit',
});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
