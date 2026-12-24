// Build with GitHub Pages base path and publish dist/ to the gh-pages branch.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// On Windows, git/gh are often installed outside PATH.
if (process.platform === 'win32') {
  const extra = ['C:\\Program Files\\Git\\cmd', 'C:\\Program Files\\GitHub CLI'];
  process.env.PATH = [...extra, process.env.PATH || ''].join(path.delimiter);
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');

function run(cmd, args, opts = {}) {
  return execFileSync(cmd, args, { cwd: dist, stdio: 'inherit', ...opts });
}

function quiet(cmd, args, opts = {}) {
  return execFileSync(cmd, args, { encoding: 'utf8', ...opts }).trim();
}

const origin = quiet('git', ['remote', 'get-url', 'origin'], { cwd: root });
const repoName = process.env.GITHUB_REPOSITORY
  || (origin.match(/github\.com[:/]([^/]+\/[^/.]+)/)?.[1] || '');

console.log(`Building for GitHub Pages${repoName ? ` (${repoName})` : ''}…`);
execFileSync(process.execPath, [path.join(root, 'node_modules', 'vite', 'bin', 'vite.js'), 'build'], {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, GITHUB_ACTIONS: 'true', GITHUB_REPOSITORY: repoName || 'owner/formula1-dashboard' },
});

if (!existsSync(path.join(dist, 'index.html'))) throw new Error('Build output missing dist/index.html');
if (!existsSync(path.join(dist, '.nojekyll'))) throw new Error('dist/.nojekyll missing');

if (!existsSync(path.join(dist, '.git'))) {
  run('git', ['init', '-b', 'gh-pages']);
}
const name = quiet('git', ['config', 'user.name'], { cwd: root }) || 'Formula 1 Dashboard';
const email = quiet('git', ['config', 'user.email'], { cwd: root }) || 'noreply@github.com';
run('git', ['config', 'user.name', name]);
run('git', ['config', 'user.email', email]);
run('git', ['add', '-A']);
run('git', ['commit', '-m', 'Publish FORMULA 1 dashboard to GitHub Pages', '--allow-empty', '--quiet']);

// Prefer the gh CLI token so HTTPS pushes don't block on an interactive prompt.
let pushUrl = origin;
try {
  const token = quiet('gh', ['auth', 'token'], { cwd: root });
  if (token && origin.startsWith('https://')) {
    pushUrl = origin.replace(/^https:\/\//, `https://x-access-token:${token}@`);
  }
} catch { /* fall back to configured git credentials */ }

run('git', ['-c', 'credential.helper=', 'push', '-f', pushUrl, 'HEAD:gh-pages']);
console.log('Published to gh-pages branch. GitHub Pages will rebuild within ~1 minute.');
