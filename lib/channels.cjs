'use strict';

const MIN_CHANNELS = 1;
const MAX_CHANNELS = 20;
const VALID_STAGES = new Set(['To create', 'Existing', 'Paused']);
const CHANNEL_PALETTE = [
  '#b69aff',
  '#78dfb1',
  '#80baff',
  '#ffaf7d',
  '#f58ea5',
  '#f5d275',
  '#67d4e6',
  '#c4f07d',
];

const DEFAULT_CHANNELS = [
  { name: 'Visual Lab', stage: 'Existing', color: CHANNEL_PALETTE[0] },
  { name: 'Cashflow Desk', stage: 'Existing', color: CHANNEL_PALETTE[1] },
  { name: 'Midnight Tales', stage: 'Existing', color: CHANNEL_PALETTE[2] },
  { name: 'Cartoon Shorts', stage: 'To create', color: CHANNEL_PALETTE[3] },
  { name: 'Focus Clips', stage: 'To create', color: CHANNEL_PALETTE[4] },
  { name: 'Quiet Loops', stage: 'To create', color: CHANNEL_PALETTE[5] },
];

/**
 * Validate and normalize a single channel entry.
 * Backward compatible with legacy `{ name, stage }` objects.
 * @param {object} raw
 * @param {number} index
 * @returns {{ name: string, stage: string, color: string }}
 */
function normalizeChannel(raw, index) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error(`Channel at index ${index} must be an object.`);
  }
  const fallbackName = DEFAULT_CHANNELS[index]?.name || `Channel ${index + 1}`;
  const name = typeof raw.name === 'string' ? raw.name.trim() : fallbackName;
  if (!name || name.length > 60) {
    throw new Error(`Channel name at index ${index} must be 1-60 characters.`);
  }
  const stage = VALID_STAGES.has(raw.stage) ? raw.stage : 'To create';
  const color =
    typeof raw.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.color)
      ? raw.color
      : CHANNEL_PALETTE[index % CHANNEL_PALETTE.length];
  return { name, stage, color };
}

/**
 * Validate a dynamic channels array (1 to 20 channels).
 * @param {unknown} channels
 * @returns {boolean}
 */
function isValidChannelsArray(channels) {
  if (!Array.isArray(channels)) return false;
  if (channels.length < MIN_CHANNELS || channels.length > MAX_CHANNELS) return false;
  return channels.every((c) => c && typeof c === 'object' && !Array.isArray(c));
}

/**
 * Normalize a channels array, enforcing count and field bounds.
 * @param {unknown} channels
 * @returns {Array<{ name: string, stage: string, color: string }>}
 */
function normalizeChannels(channels) {
  if (!isValidChannelsArray(channels)) {
    throw new Error(`Channels must be an array of ${MIN_CHANNELS}-${MAX_CHANNELS} items.`);
  }
  return channels.map((c, i) => normalizeChannel(c, i));
}

/**
 * Validate and extract aggregate metrics rows from a CreatorOS-review.json export.
 * Supports both legacy exports (no name field -> fallback names) and dynamic exports.
 * @param {object} data
 * @returns {Array<{ channel: string, views: number, visits: number, orders: number, revenue: number }>}
 */
function parseReviewMetrics(data) {
  if (!data || typeof data !== 'object' || !isValidChannelsArray(data.channels)) {
    throw new Error(`Invalid dashboard export: expected ${MIN_CHANNELS}-${MAX_CHANNELS} channels.`);
  }
  const metrics = data.channels.map((entry, i) => {
    const channel =
      typeof entry.name === 'string' && entry.name.trim()
        ? entry.name.trim().slice(0, 60)
        : DEFAULT_CHANNELS[i]?.name || `Channel ${i + 1}`;
    const views = Number(entry.views);
    const visits = Number(entry.visits);
    const orders = Number(entry.orders);
    const revenue = Number(entry.revenue);
    for (const [k, v] of Object.entries({ views, visits, orders, revenue })) {
      if (!Number.isFinite(v) || v < 0) {
        throw new Error(`Invalid metric "${k}" for channel "${channel}".`);
      }
    }
    return { channel, views, visits, orders, revenue };
  });
  return metrics;
}

module.exports = {
  MIN_CHANNELS,
  MAX_CHANNELS,
  VALID_STAGES,
  CHANNEL_PALETTE,
  DEFAULT_CHANNELS,
  normalizeChannel,
  isValidChannelsArray,
  normalizeChannels,
  parseReviewMetrics,
};
