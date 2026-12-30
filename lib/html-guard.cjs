#!/usr/bin/env node
'use strict';

/**
 * SceneLoom HTML Composition Guard (defense-in-depth static validator).
 *
 * IMPORTANT SECURITY LIMITATION:
 * This validator performs static allowlist checking, entity decoding, style/script
 * hazard scanning, JS syntax verification, and CSP meta-tag injection.
 * It is NOT a complete security sandbox against adversarial HTML or JavaScript.
 * Always render untrusted LLM-generated HTML inside an isolated, network-disabled
 * environment and review unfamiliar code before executing it.
 */

const fs = require('node:fs');
const vm = require('node:vm');

const DEFAULT_MAX_BYTES = 100_000;
const DEFAULT_REQUIRED_FLAGS = [
  'data-composition-id="main"',
  'data-width="540"',
  'data-height="960"',
  'data-duration="8"',
  'hf-seek',
  '__timelines',
];

const STRICT_CSP =
  "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; " +
  "img-src data:; font-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'";

const ALLOWED_TAGS = new Set([
  'html',
  'head',
  'body',
  'title',
  'meta',
  'style',
  'script',
  'canvas',
  'div',
  'span',
  'main',
  'section',
  'p',
  'h1',
  'h2',
  'h3',
]);

const ALLOWED_ATTRS_BY_TAG = {
  html: new Set(['lang']),
  head: new Set([]),
  body: new Set([
    'class',
    'id',
    'style',
    'data-composition-id',
    'data-start',
    'data-duration',
    'data-width',
    'data-height',
    'data-fps',
  ]),
  title: new Set([]),
  meta: new Set(['charset', 'name', 'content', 'http-equiv']),
  style: new Set([]),
  script: new Set([]),
  canvas: new Set(['id', 'class', 'width', 'height', 'style', 'data-start', 'data-duration', 'data-track-index']),
  div: new Set([
    'id',
    'class',
    'style',
    'data-composition-id',
    'data-start',
    'data-duration',
    'data-width',
    'data-height',
    'data-fps',
    'data-track-index',
  ]),
  span: new Set(['id', 'class', 'style']),
  main: new Set([
    'id',
    'class',
    'style',
    'data-composition-id',
    'data-start',
    'data-duration',
    'data-width',
    'data-height',
    'data-fps',
  ]),
  section: new Set(['id', 'class', 'style', 'data-start', 'data-duration']),
  p: new Set(['id', 'class', 'style']),
  h1: new Set(['id', 'class', 'style']),
  h2: new Set(['id', 'class', 'style']),
  h3: new Set(['id', 'class', 'style']),
};

const NAMED_ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  colon: ':',
  tab: '\t',
  newline: '\n',
  nbsp: ' ',
};

const BLOCKED_CSS_PATTERNS = [
  { name: 'css_url', re: /\burl\s*\(/i },
  { name: 'css_import', re: /@import\b/i },
  { name: 'css_charset', re: /@charset\b/i },
  { name: 'css_expression', re: /\bexpression\s*\(/i },
  { name: 'css_behavior', re: /\bbehavior\s*:/i },
  { name: 'css_moz_binding', re: /-moz-binding\s*:/i },
  { name: 'css_protocol', re: /\b(?:https?|file|javascript|vbscript|data)\s*:/i },
  { name: 'css_escape', re: /\\[0-9a-fA-F]{1,6}/ },
];

const BLOCKED_JS_PATTERNS = [
  { name: 'js_network_fetch', re: /\bfetch\b/i },
  { name: 'js_xhr', re: /\bXMLHttpRequest\b/i },
  { name: 'js_websocket', re: /\bWebSocket\b/i },
  { name: 'js_eventsource', re: /\bEventSource\b/i },
  { name: 'js_sendbeacon', re: /\bsendBeacon\b/i },
  { name: 'js_rtc', re: /\bRTCPeerConnection\b/i },
  { name: 'js_eval', re: /\beval\b/ },
  { name: 'js_function_ctor', re: /\b(?:Async|Generator|AsyncGenerator)?Function\b/ },
  { name: 'js_constructor_escape', re: /\bconstructor\b/ },
  { name: 'js_proto', re: /\b__proto__\b|\bprototype\b|\bsetPrototypeOf\b/ },
  { name: 'js_import', re: /\bimport\s*[(\s"'{*]/ },
  { name: 'js_importscripts', re: /\bimportScripts\b/ },
  { name: 'js_require', re: /\brequire\s*\(/ },
  { name: 'js_process', re: /\bprocess\b/ },
  { name: 'js_worker', re: /\b(?:Shared|Service)?Worker\b/ },
  { name: 'js_storage', re: /\b(?:localStorage|sessionStorage|indexedDB|cookie)\b/ },
  { name: 'js_dom_injection', re: /\b(?:innerHTML|outerHTML|insertAdjacentHTML|srcdoc|document\s*\.\s*write(?:ln)?)\b/ },
  { name: 'js_create_element', re: /\bcreateElement(?:NS)?\b/ },
  { name: 'js_script_string', re: /<\s*\/?\s*script\b/i },
  { name: 'js_timers', re: /\b(?:setTimeout|setInterval|setImmediate|requestAnimationFrame|queueMicrotask)\b/ },
  { name: 'js_navigation', re: /\b(?:location|history|navigator)\b|\bwindow\s*\.\s*open\b/ },
  { name: 'js_reflect_proxy', re: /\b(?:Reflect|Proxy)\b/ },
  { name: 'js_dynamic_bracket_window', re: /\b(?:window|self|globalThis|top|parent|frames)\s*\[/ },
  { name: 'js_escape_obfuscation', re: /\\u[0-9a-fA-F]{4}|\\u\{[0-9a-fA-F]+\}|\\x[0-9a-fA-F]{2}/ },
  { name: 'js_fromcharcode', re: /\b(?:fromCharCode|fromCodePoint|atob|btoa)\b/ },
  { name: 'js_protocol', re: /\b(?:https?|file|javascript|vbscript|ftp|ws|wss)\s*:/i },
  { name: 'js_data_url', re: /\bdata\s*:\s*(?:text\/html|image\/svg|application\/)/i },
  { name: 'js_with_statement', re: /\bwith\s*\(/ },
];

/**
 * Strip ANSI/VT escape sequences if present in CLI logs.
 * @param {string} input
 * @returns {string}
 */
function stripVt(input) {
  const { stripVTControlCharacters } = require('node:util');
  return typeof stripVTControlCharacters === 'function'
    ? stripVTControlCharacters(input)
    : input;
}

/**
 * Decode common HTML character references for security inspection.
 * @param {string} value
 * @returns {string}
 */
function decodeHtmlEntities(value) {
  return String(value)
    .replace(/&#x([0-9a-fA-F]+);?/g, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&#([0-9]+);?/g, (_, dec) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&([a-zA-Z]+);/g, (m, name) => NAMED_ENTITIES[name.toLowerCase()] ?? m);
}

/**
 * Validate CSS text against disallowed URL/import/expression patterns.
 * @param {string} cssText
 * @param {string} context
 */
function assertSafeCss(cssText, context) {
  const decoded = decodeHtmlEntities(cssText);
  for (const rule of BLOCKED_CSS_PATTERNS) {
    if (rule.re.test(decoded)) {
      throw new Error(`Blocked CSS pattern (${rule.name}) in ${context}.`);
    }
  }
}

/**
 * Validate inline JavaScript text for syntax and blocked APIs.
 * @param {string} jsText
 */
function assertSafeScript(jsText) {
  // Reject non-ASCII control characters or invisible Unicode formatters inside scripts.
  if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u202A-\u202E\uFEFF]/.test(jsText)) {
    throw new Error('Blocked hidden/control character inside <script>.');
  }
  for (const rule of BLOCKED_JS_PATTERNS) {
    if (rule.re.test(jsText)) {
      throw new Error(`Blocked JavaScript pattern (${rule.name}).`);
    }
  }
  new vm.Script(jsText);
}

/**
 * Parse attributes inside a start tag string. Rejects malformed/duplicate attributes.
 * @param {string} attrSource
 * @returns {Array<{ name: string, value: string }>}
 */
function parseAttributes(attrSource) {
  const attrs = [];
  const seen = new Set();
  let i = 0;
  const len = attrSource.length;

  while (i < len) {
    while (i < len && /\s/.test(attrSource[i])) i++;
    if (i >= len) break;

    if (attrSource[i] === '/' && i + 1 === len) break;

    const nameStart = i;
    while (i < len && !/[\s=/>"'`]/.test(attrSource[i])) i++;
    const rawName = attrSource.slice(nameStart, i);
    if (!rawName || !/^[a-zA-Z][a-zA-Z0-9-]*$/.test(rawName)) {
      throw new Error(`Malformed or unsafe attribute name: "${rawName || attrSource.slice(i, i + 8)}".`);
    }
    const name = rawName.toLowerCase();
    if (seen.has(name)) {
      throw new Error(`Duplicate attribute "${name}".`);
    }
    seen.add(name);

    while (i < len && /\s/.test(attrSource[i])) i++;
    let value = '';
    if (i < len && attrSource[i] === '=') {
      i++;
      while (i < len && /\s/.test(attrSource[i])) i++;
      if (i >= len) throw new Error(`Missing value for attribute "${name}".`);
      const quote = attrSource[i];
      if (quote === '"' || quote === "'") {
        i++;
        const valStart = i;
        const close = attrSource.indexOf(quote, i);
        if (close === -1) throw new Error(`Unclosed quote in attribute "${name}".`);
        value = attrSource.slice(valStart, close);
        i = close + 1;
      } else {
        const valStart = i;
        while (i < len && !/[\s>]/.test(attrSource[i])) i++;
        value = attrSource.slice(valStart, i);
        if (value.includes('`')) throw new Error(`Backtick disallowed in attribute "${name}".`);
      }
    }
    attrs.push({ name, value });
  }
  return attrs;
}

/**
 * Scan and validate HTML tags, attributes, inline styles, and inline scripts.
 * @param {string} html
 */
function scanDocument(html) {
  // Reject HTML comments containing angle brackets or conditional directives.
  for (const commentMatch of html.matchAll(/<!--([\s\S]*?)-->/g)) {
    const body = commentMatch[1];
    if (/[<>]|\[if\b|\[endif\b/i.test(body)) {
      throw new Error('Unsafe or conditional HTML comment detected.');
    }
  }
  if (/<!(?!doctype\s+html\s*>)/i.test(html.replace(/<!--[\s\S]*?-->/g, ''))) {
    throw new Error('Disallowed HTML declaration or processing instruction.');
  }

  // Strip benign comments before tag scanning.
  const withoutComments = html.replace(/<!--[\s\S]*?-->/g, '');
  let i = 0;
  let headCount = 0;
  let scriptCount = 0;
  let styleCount = 0;
  let openPlainHead = false;

  while (i < withoutComments.length) {
    const lt = withoutComments.indexOf('<', i);
    if (lt === -1) break;

    if (withoutComments.slice(lt, lt + 9).toLowerCase() === '<!doctype') {
      const end = withoutComments.indexOf('>', lt);
      if (end === -1) throw new Error('Unclosed DOCTYPE declaration.');
      i = end + 1;
      continue;
    }

    const closing = withoutComments[lt + 1] === '/';
    const nameStart = lt + (closing ? 2 : 1);
    let p = nameStart;
    while (p < withoutComments.length && /[a-zA-Z0-9-]/.test(withoutComments[p])) p++;
    const tagName = withoutComments.slice(nameStart, p).toLowerCase();

    if (!tagName || !ALLOWED_TAGS.has(tagName)) {
      throw new Error(`Disallowed or malformed HTML tag: <${closing ? '/' : ''}${tagName || '?'}>.`);
    }

    // Find tag end '>' respecting quotes in attributes.
    let gt = p;
    let inQuote = null;
    while (gt < withoutComments.length) {
      const ch = withoutComments[gt];
      if (inQuote) {
        if (ch === inQuote) inQuote = null;
      } else if (ch === '"' || ch === "'") {
        inQuote = ch;
      } else if (ch === '>') {
        break;
      } else if (ch === '<') {
        throw new Error(`Unexpected '<' inside <${tagName}> tag.`);
      }
      gt++;
    }
    if (gt >= withoutComments.length || inQuote) {
      throw new Error(`Unclosed <${tagName}> tag.`);
    }

    const rawAttrs = withoutComments.slice(p, gt);

    if (closing) {
      if (rawAttrs.trim()) throw new Error(`Attributes disallowed on closing tag </${tagName}>.`);
      i = gt + 1;
      continue;
    }

    const attrs = parseAttributes(rawAttrs);
    const allowedAttrs = ALLOWED_ATTRS_BY_TAG[tagName];

    for (const attr of attrs) {
      if (attr.name.startsWith('on')) {
        throw new Error(`Inline event handler "${attr.name}" is blocked on <${tagName}>.`);
      }
      if (!allowedAttrs || !allowedAttrs.has(attr.name)) {
        throw new Error(`Disallowed attribute "${attr.name}" on <${tagName}>.`);
      }
      const decodedVal = decodeHtmlEntities(attr.value);
      if (/\b(?:javascript|vbscript|https?|file)\s*:/i.test(decodedVal)) {
        throw new Error(`Blocked URI scheme in attribute "${attr.name}" on <${tagName}>.`);
      }
      if (attr.name === 'style') {
        assertSafeCss(decodedVal, `<${tagName} style>`);
      }
      if (tagName === 'meta' && attr.name === 'http-equiv') {
        if (decodedVal.trim().toLowerCase() !== 'content-security-policy') {
          throw new Error(`Blocked meta http-equiv value "${decodedVal}".`);
        }
      }
    }

    if (tagName === 'head') {
      headCount++;
      if (attrs.length === 0) openPlainHead = true;
    }

    if (tagName === 'script') {
      scriptCount++;
      if (attrs.length > 0) {
        throw new Error('Attributes are disallowed on <script> tags.');
      }
      const closeRe = /<\s*\/\s*script\s*>/gi;
      closeRe.lastIndex = gt + 1;
      const closeMatch = closeRe.exec(withoutComments);
      if (!closeMatch) throw new Error('Unclosed <script> tag.');
      const jsBody = withoutComments.slice(gt + 1, closeMatch.index);
      assertSafeScript(jsBody);
      i = closeMatch.index + closeMatch[0].length;
      continue;
    }

    if (tagName === 'style') {
      styleCount++;
      if (attrs.length > 0) {
        throw new Error('Attributes are disallowed on <style> tags.');
      }
      const closeRe = /<\s*\/\s*style\s*>/gi;
      closeRe.lastIndex = gt + 1;
      const closeMatch = closeRe.exec(withoutComments);
      if (!closeMatch) throw new Error('Unclosed <style> tag.');
      const cssBody = withoutComments.slice(gt + 1, closeMatch.index);
      assertSafeCss(cssBody, '<style>');
      i = closeMatch.index + closeMatch[0].length;
      continue;
    }

    i = gt + 1;
  }

  if (headCount !== 1 || !openPlainHead) {
    throw new Error('Composition must contain exactly one plain <head> tag.');
  }

  return { headCount, scriptCount, styleCount };
}

/**
 * Extract, validate, and CSP-harden a single HTML composition document.
 * @param {string} rawInput
 * @param {object} [options]
 * @param {number} [options.maxBytes=100000]
 * @param {string[]} [options.requiredFlags]
 * @param {boolean} [options.injectCsp=true]
 * @returns {{ html: string, stats: { bytes: number, headCount: number, scriptCount: number, styleCount: number } }}
 */
function validateComposition(rawInput, options = {}) {
  if (typeof rawInput !== 'string') {
    throw new Error('Composition input must be a string.');
  }
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_BYTES;
  const requiredFlags = options.requiredFlags ?? DEFAULT_REQUIRED_FLAGS;
  const injectCsp = options.injectCsp ?? true;

  const clean = stripVt(rawInput);
  if (clean.includes('\0')) {
    throw new Error('Composition must not contain null bytes.');
  }

  const matches = [...clean.matchAll(/<!doctype\s+html\s*>[\s\S]*?<\/html\s*>/gi)];
  if (matches.length !== 1) {
    throw new Error('Input must contain exactly one complete <!doctype html>...</html> document.');
  }

  const html = matches[0][0];
  const bytes = Buffer.byteLength(html, 'utf8');
  if (bytes > maxBytes) {
    throw new Error(`Composition exceeds max size (${bytes} > ${maxBytes} bytes).`);
  }

  for (const flag of requiredFlags) {
    if (!html.includes(flag)) {
      throw new Error(`Composition missing required marker: ${flag}`);
    }
  }

  const counts = scanDocument(html);

  const output = injectCsp
    ? html.replace(/<head\s*>/i, `<head><meta http-equiv="Content-Security-Policy" content="${STRICT_CSP}">`)
    : html;

  return {
    html: output,
    stats: { bytes, ...counts },
  };
}

/**
 * Backward-compatible helper returning hardened HTML string directly.
 * @param {string} rawInput
 * @param {object} [options]
 * @returns {string}
 */
function extractHtml(rawInput, options = {}) {
  return validateComposition(rawInput, options).html;
}

function runCli(argv = process.argv.slice(2)) {
  const args = [...argv];
  const formatFlag = args.find((a) => a.startsWith('--format='));
  const format = formatFlag ? formatFlag.split('=')[1].toLowerCase() : args.includes('--json') ? 'json' : 'text';
  const writeOutIdx = args.indexOf('--out');
  let outFile = '';
  if (writeOutIdx !== -1) {
    outFile = args[writeOutIdx + 1] || '';
    if (!outFile) {
      console.error('Error: --out requires a file path.');
      process.exit(1);
    }
    args.splice(writeOutIdx, 2);
  }
  const files = args.filter((a) => !a.startsWith('--'));
  const targetLabel = files[0] || '<stdin>';
  const readStdin = args.includes('--stdin') || files.length === 0;

  if (args.includes('--help') || args.includes('-h')) {
    console.log(
      [
        'Usage: sceneloom-html-guard <file.html> [--out hardened.html] [--format=text|json|github] [--json]',
        '       sceneloom-html-guard --stdin [--out hardened.html] [--format=text|json|github] [--json]',
        '',
        'Defense-in-depth static validator for self-contained HyperFrames HTML compositions.',
        'NOTE: Not a complete security sandbox. Always render untrusted HTML in isolation.',
      ].join('\n')
    );
    return;
  }

  try {
    const raw = readStdin ? fs.readFileSync(0, 'utf8') : fs.readFileSync(files[0], 'utf8');
    const result = validateComposition(raw);
    if (outFile) fs.writeFileSync(outFile, result.html, 'utf8');
    if (format === 'json') {
      console.log(
        JSON.stringify({
          ok: true,
          bytes: result.stats.bytes,
          scripts: result.stats.scriptCount,
          styles: result.stats.styleCount,
          note: 'Defense-in-depth static check only; not a complete security sandbox.',
        })
      );
    } else if (format === 'github') {
      console.log(
        `::notice file=${targetLabel},title=SceneLoom HTML Guard::PASS (${result.stats.bytes} bytes, ` +
          `${result.stats.scriptCount} script(s), ${result.stats.styleCount} style(s)). Static check only.`
      );
    } else {
      console.log(
        `PASS: ${result.stats.bytes} bytes, ${result.stats.scriptCount} script(s), ${result.stats.styleCount} style(s).` +
          (outFile ? ` Wrote hardened HTML to ${outFile}.` : '')
      );
      console.log('Note: Static validation is defense-in-depth only, not a complete security sandbox.');
    }
  } catch (err) {
    if (format === 'json') {
      console.log(JSON.stringify({ ok: false, error: err.message }));
    } else if (format === 'github') {
      const safeMsg = String(err.message).replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A');
      console.log(`::error file=${targetLabel},title=SceneLoom HTML Guard::FAIL: ${safeMsg}`);
    } else {
      console.error(`FAIL: ${err.message}`);
    }
    process.exitCode = 1;
  }
}

if (require.main === module) {
  runCli();
}

module.exports = {
  DEFAULT_MAX_BYTES,
  DEFAULT_REQUIRED_FLAGS,
  STRICT_CSP,
  decodeHtmlEntities,
  validateComposition,
  extractHtml,
};
