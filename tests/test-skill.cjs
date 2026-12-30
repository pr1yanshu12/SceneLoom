'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const SKILL_DIR = path.resolve(__dirname, '..', 'skills', 'sceneloom-brief');
const manifest = JSON.parse(fs.readFileSync(path.join(SKILL_DIR, 'skill.json'), 'utf8'));
const skillMd = fs.readFileSync(path.join(SKILL_DIR, 'SKILL.md'), 'utf8');

assert.equal(manifest.name, 'sceneloom-brief');
assert.equal(manifest.license, 'MIT');
assert.equal(manifest.permissions.filesystem, 'read-only');
assert.equal(manifest.permissions.network, false);
assert.equal(manifest.permissions.publish, false);
assert.equal(manifest.permissions.spend, false);

assert(skillMd.startsWith('---'), 'SKILL.md must include YAML frontmatter');
assert(skillMd.includes('name: sceneloom-brief'));
assert(skillMd.includes('Read-only only:'));
assert(skillMd.includes('not a complete security sandbox') || skillMd.includes('**not** a complete security sandbox'));
assert(!/[A-Za-z]:\\+Users\\+/i.test(skillMd + JSON.stringify(manifest)), 'Absolute Windows user path found in skill');
assert(!/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(skillMd + JSON.stringify(manifest)), 'Email address found in skill');
assert(!/\$29\b|creator kit|income and profit kit/i.test(skillMd + JSON.stringify(manifest)), 'Private product reference found in skill');

console.log('OpenClaw skill tests passed: read-only manifest, frontmatter, safety notices, zero paths/emails/offers');
