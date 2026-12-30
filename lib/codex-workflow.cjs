'use strict';

/**
 * Optional read-only Codex maintainer helper.
 * Produces a safe, secret-free repository summary for PR triage or code review
 * inside local Codex CLI sessions. Zero network calls, zero API keys, zero commits.
 */

const fs = require('node:fs');
const path = require('node:path');
const cp = require('node:child_process');

const ROOT_DIR = path.resolve(__dirname, '..');

function safeGit(args) {
  const r = cp.spawnSync('git', args, {
    cwd: ROOT_DIR,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    timeout: 4000,
    windowsHide: true,
  });
  if (r.error || r.status !== 0) return '';
  return (r.stdout || '').trim();
}

function buildCodexContext() {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'package.json'), 'utf8'));
  const changed = safeGit(['status', '--short'])
    .split(/\r?\n/)
    .filter(Boolean)
    .slice(0, 60);
  const recentCommits = safeGit(['log', '-n', '5', '--pretty=format:%h %ad %s', '--date=short'])
    .split(/\r?\n/)
    .filter(Boolean);

  return {
    project: pkg.name,
    version: pkg.version,
    license: pkg.license,
    requiredDependencies: Object.keys(pkg.dependencies || {}),
    optionalDependencies: Object.keys(pkg.optionalDependencies || {}),
    verificationCommand: 'npm test',
    guideFile: 'AGENTS.md',
    safetyRules: [
      'Keep core Studio, CLI, doctor, and html-guard zero-dependency.',
      'Never commit secrets, emails, .env, openclaw.json, .state/, /briefs/, or /dispatch-workspace/.',
      'Treat html-guard as defense-in-depth static validation, never a complete sandbox.',
      'Record private/OSS contract changes in docs/INTEGRATION_CHANGELOG.md.',
    ],
    recentCommits,
    changedFileCount: changed.length,
    changedFilesSample: changed,
  };
}

function formatCodexContextMarkdown(ctx) {
  return [
    `# ${ctx.project} v${ctx.version} — Codex Maintainer Context (Read-Only)`,
    '',
    `- **License:** ${ctx.license}`,
    `- **Required dependencies:** ${ctx.requiredDependencies.length}`,
    `- **Optional dependencies:** ${ctx.optionalDependencies.join(', ') || 'none'}`,
    `- **Verification:** \`${ctx.verificationCommand}\``,
    `- **Contributor rules:** see \`${ctx.guideFile}\``,
    '',
    '## Safety Reminders',
    ...ctx.safetyRules.map((r) => `- ${r}`),
    '',
    '## Recent Commits (Redacted: No Author Emails)',
    ...(ctx.recentCommits.length ? ctx.recentCommits.map((c) => `- ${c}`) : ['- (none)']),
    '',
    `## Working Tree (${ctx.changedFileCount} entries)`,
    ...(ctx.changedFilesSample.length ? ctx.changedFilesSample.map((f) => `- \`${f}\``) : ['- Clean working tree']),
  ].join('\n');
}

module.exports = {
  buildCodexContext,
  formatCodexContextMarkdown,
};
