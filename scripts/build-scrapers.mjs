/**
 * Compiles lib/scrapers to a temp dir with the project's own TypeScript, so
 * plain `node` scripts can import it. Shared by test-scrapers.mjs and
 * scrape-url.mjs — no ts-node/tsx install required.
 */

import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export function buildScrapers({ quiet = false } = {}) {
  const buildDir = mkdtempSync(join(tmpdir(), 'jk-scrapers-'));
  const tsc = join(projectRoot, 'node_modules', 'typescript', 'bin', 'tsc');

  execFileSync(
    process.execPath,
    [
      tsc,
      '--outDir', buildDir,
      '--rootDir', join(projectRoot, 'lib', 'scrapers'),
      '--module', 'commonjs',
      '--moduleResolution', 'node',
      '--target', 'es2022',
      '--esModuleInterop',
      '--skipLibCheck',
      '--strict',
      join(projectRoot, 'lib', 'scrapers', 'index.ts'),
    ],
    { stdio: quiet ? 'pipe' : 'inherit' }
  );

  const require = createRequire(import.meta.url);

  return {
    /** load('sites/amazon.js') -> the compiled module */
    load: (relativePath) => require(join(buildDir, relativePath)),
    cleanup: () => rmSync(buildDir, { recursive: true, force: true }),
  };
}
