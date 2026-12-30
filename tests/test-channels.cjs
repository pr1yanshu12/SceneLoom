'use strict';

const assert = require('node:assert/strict');
const {
  MIN_CHANNELS,
  MAX_CHANNELS,
  DEFAULT_CHANNELS,
  isValidChannelsArray,
  normalizeChannels,
  parseReviewMetrics,
} = require('../lib/channels.cjs');

// Default channels
assert.equal(DEFAULT_CHANNELS.length, 6);
assert.equal(isValidChannelsArray(DEFAULT_CHANNELS), true);

// Dynamic channel counts (1 to 20 valid, 0 and 21 invalid)
const one = [{ name: 'Solo Channel', stage: 'Existing' }];
assert.equal(normalizeChannels(one).length, 1);
assert.match(normalizeChannels(one)[0].color, /^#[0-9a-fA-F]{6}$/);

const twenty = Array.from({ length: MAX_CHANNELS }, (_, i) => ({ name: `Ch ${i + 1}`, stage: 'To create' }));
assert.equal(normalizeChannels(twenty).length, 20);

assert.equal(isValidChannelsArray([]), false);
assert.equal(isValidChannelsArray(Array.from({ length: MAX_CHANNELS + 1 }, (_, i) => ({ name: `Ch ${i}` }))), false);
assert.equal(isValidChannelsArray('not-an-array'), false);
assert.equal(isValidChannelsArray([null]), false);

// Legacy 6-channel objects without color/stage defaults
const legacy = Array.from({ length: 6 }, (_, i) => ({ name: `Legacy ${i}` }));
const normalized = normalizeChannels(legacy);
assert.equal(normalized.length, 6);
assert.equal(normalized[0].stage, 'To create');
assert.match(normalized[0].color, /^#[0-9a-fA-F]{6}$/);

// Invalid names rejected
assert.throws(() => normalizeChannels([{ name: '   ', stage: 'Existing' }]));
assert.throws(() => normalizeChannels([{ name: 'a'.repeat(61), stage: 'Existing' }]));

// Review metrics parsing (dynamic + legacy fallback names + negative rejected)
const metrics = parseReviewMetrics({
  version: 1,
  channels: [
    { name: 'Alpha', views: 100, visits: 10, orders: 2, revenue: 50 },
    { views: 0, visits: 0, orders: 0, revenue: 0 },
  ],
});
assert.equal(metrics.length, 2);
assert.equal(metrics[0].channel, 'Alpha');
assert.equal(metrics[1].channel, DEFAULT_CHANNELS[1].name);
assert.throws(() =>
  parseReviewMetrics({ channels: [{ name: 'Bad', views: -1, visits: 0, orders: 0, revenue: 0 }] })
);
assert.throws(() =>
  parseReviewMetrics({ channels: [{ name: 'Bad', views: NaN, visits: 0, orders: 0, revenue: 0 }] })
);

assert.equal(MIN_CHANNELS, 1);
console.log('Channel tests passed: dynamic bounds (1-20), legacy compatibility, and metric validation');
