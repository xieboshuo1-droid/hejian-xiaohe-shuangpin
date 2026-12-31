/*
 * Xiaohe Shuangpin browser engine.
 *
 * Bundled by tools/pinyin-build/build.mjs into assets/js/pinyin-engine.js as a
 * self-contained classic-script IIFE exposing window.XHPinyin.  pinyin-pro
 * (MIT) is bundled with all of its data; there is no network or DOM access.
 */

import { pinyin as pinyinPro } from 'pinyin-pro';
import {
  isHanziChar,
  parseSyllable,
  normalizePinyin,
  stripTones,
  toneNumber,
  syllableInfo,
} from './mapping.js';
import { computeOverrides } from './corrections.js';

const VERSION = __XH_VERSION__;

/* ------------------------------------------------------------------ */
/* pinyin-pro alignment                                                */
/* ------------------------------------------------------------------ */

/**
 * Run pinyin-pro over the whole text and align its per-code-point entries
 * with the original JS string.
 *
 * pinyin-pro's default `type: 'all'` output emits one entry per Unicode code
 * point (non-Hanzi included: punctuation, whitespace, Latin, digits, emoji,
 * combining marks...).  For astral code points the entry's `origin` is the
 * two-code-unit surrogate pair.  We therefore advance by origin.length,
 * which yields UTF-16 code-unit indices into the original string.
 *
 * If pinyin-pro ever re-groups characters, fall back to a code-point walk
 * and greedy origin matching so charIndex stays correct.
 */
function alignEntries(text) {
  let entries;
  try {
    entries = pinyinPro(text, { type: 'all' });
  } catch (_e) {
    entries = [];
  }
  if (!Array.isArray(entries)) entries = [];

  const aligned = [];
  let offset = 0;
  let ok = true;
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    const origin = entry && typeof entry.origin === 'string' ? entry.origin : '';
    if (!origin || !text.startsWith(origin, offset)) {
      ok = false;
      break;
    }
    aligned.push({ char: origin, charIndex: offset, entry });
    offset += origin.length;
  }
  if (ok && offset === text.length) return aligned;
  return alignFallback(text, entries);
}

function alignFallback(text, entries) {
  const codePoints = [];
  let off = 0;
  for (const ch of text) {
    codePoints.push({ char: ch, charIndex: off });
    off += ch.length;
  }
  if (codePoints.length === entries.length) {
    return codePoints.map((cp, i) => ({ ...cp, entry: entries[i] }));
  }
  // Greedy origin matching; unmatched code points are kept as unaligned.
  const result = [];
  let e = 0;
  let c = 0;
  while (c < codePoints.length) {
    const cur = codePoints[c];
    if (e < entries.length && entries[e] && typeof entries[e].origin === 'string' && entries[e].origin) {
      const origin = entries[e].origin;
      if (text.startsWith(origin, cur.charIndex)) {
        const end = cur.charIndex + origin.length;
        let first = true;
        while (c < codePoints.length && codePoints[c].charIndex < end) {
          result.push({ ...codePoints[c], entry: first ? entries[e] : null });
          first = false;
          c += 1;
        }
        e += 1;
        continue;
      }
      const found = text.indexOf(origin, cur.charIndex);
      if (found > cur.charIndex) {
        while (c < codePoints.length && codePoints[c].charIndex < found) {
          result.push({ ...codePoints[c], entry: null });
          c += 1;
        }
        continue;
      }
      e += 1; // origin not present in text; skip entry
      continue;
    }
    result.push({ ...codePoints[c], entry: null });
    c += 1;
  }
  return result;
}

/* ------------------------------------------------------------------ */
/* Reading resolution (pinyin-pro readings + curated corrections)      */
/* ------------------------------------------------------------------ */

/**
 * Returns [{ char, charIndex, hanzi, pinyin, hasReading }, ...] in text order.
 * pinyin is tone-marked display pinyin; corrections override pinyin-pro for
 * the curated polyphone patterns.
 */
function resolveReadings(input) {
  const aligned = alignEntries(input);
  const overrides = computeOverrides(input);
  const items = [];
  for (const item of aligned) {
    const char = item.char;
    const hanzi = isHanziChar(char);
    const entry = item.entry;
    let reading = '';
    if (hanzi && entry && typeof entry.pinyin === 'string' && entry.pinyin) {
      reading = entry.pinyin;
    }
    if (hanzi && overrides.has(item.charIndex)) {
      reading = overrides.get(item.charIndex);
    }
    items.push({
      char,
      charIndex: item.charIndex,
      hanzi,
      pinyin: reading,
      hasReading: reading !== '',
    });
  }
  return items;
}

/** Build one analyze() unit from a reading item, or return { error }. */
function unitFromReading(item) {
  const display = item.pinyin;
  const pinyinPlain = stripTones(display);
  const normalized = normalizePinyin(pinyinPlain);
  const parsed = normalized ? parseSyllable(normalized) : null;
  if (!parsed) return null;
  return {
    char: item.char,
    charIndex: item.charIndex,
    pinyin: display,
    pinyinPlain,
    initial: parsed.initial,
    final: parsed.final,
    initialKey: parsed.initialKey,
    finalKey: parsed.finalKey,
    code: parsed.code,
    zeroInitial: parsed.zeroInitial,
  };
}

/* ------------------------------------------------------------------ */
/* Public API                                                          */
/* ------------------------------------------------------------------ */

const MANDARIN_TONE_MARKS = /[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜńňǹḿếềểễệ]/;

/**
 * Convert one pinyin syllable to its Xiaohe code.
 * Accepts tone marks, tone numbers, ü/v/u:, and any letter case; normalizes.
 * Returns null for anything that is not an encodable Mandarin syllable.
 */
function syllableToCode(pinyin) {
  const info = syllableInfo(pinyin);
  if (!info) return null;
  return {
    pinyin: info.pinyin,
    initial: info.initial,
    final: info.final,
    initialKey: info.initialKey,
    finalKey: info.finalKey,
    code: info.code,
    zeroInitial: info.zeroInitial,
    initialKind: info.initialKind,
  };
}

function unitToCharResult(unit) {
  return {
    char: unit.char,
    pinyin: unit.pinyin,
    pinyinPlain: unit.pinyinPlain,
    initial: unit.initial,
    final: unit.final,
    initialKey: unit.initialKey,
    finalKey: unit.finalKey,
    code: unit.code,
    zeroInitial: unit.zeroInitial,
  };
}

/**
 * Convert one Hanzi to its default Xiaohe code, with optional context.
 *
 * options:
 *   reading: explicit pinyin reading to use instead of context/default
 *            (e.g. { reading: 'yuè' } for 乐).
 *   context: text in which to resolve the character (e.g. '音乐' for 乐).
 *   index:   UTF-16 index of the character within `context` (or within a
 *            multi-character `char` string); defaults to the first occurrence.
 *
 * A multi-character `char` string is treated as context and returns its
 * first Hanzi unit (e.g. charToCode('长得很高') → 长 zhǎng).  If `context`
 * does not contain the character, the isolated default reading is used.
 */
function charToCode(char, options) {
  if (typeof char !== 'string') return null;
  const opts = options && typeof options === 'object' ? options : {};
  const chars = Array.from(char);
  if (chars.length === 0) return null;
  const targetChar = chars[0];

  if (typeof opts.reading === 'string') {
    const info = syllableToCode(opts.reading);
    if (!info) return null;
    const display = opts.reading.trim().toLowerCase();
    const pinyin = MANDARIN_TONE_MARKS.test(display) ? display : info.pinyin;
    return {
      char: targetChar,
      pinyin,
      pinyinPlain: stripTones(pinyin),
      initial: info.initial,
      final: info.final,
      initialKey: info.initialKey,
      finalKey: info.finalKey,
      code: info.code,
      zeroInitial: info.zeroInitial,
    };
  }

  if (typeof opts.context === 'string' || chars.length > 1) {
    const contextText = typeof opts.context === 'string' ? opts.context : char;
    const result = analyze(contextText);
    let unit = null;
    if (Number.isInteger(opts.index)) {
      unit = result.units.find((u) => u.charIndex === opts.index) || null;
    } else {
      unit = result.units.find((u) => u.char === targetChar) || null;
      if (!unit && chars.length > 1) unit = result.units[0] || null;
    }
    if (unit) return unitToCharResult(unit);
    if (chars.length > 1) return null;
    // single char: context did not contain a readable occurrence → default
  }

  const isolated = analyze(targetChar);
  return isolated.units.length ? unitToCharResult(isolated.units[0]) : null;
}

/**
 * Analyze a text: whole-text pinyin-pro segmentation + polyphone corrections
 * + Xiaohe codes.
 *
 * units     Hanzi with a valid 2-key code (charIndex = UTF-16 index in text).
 * skipped   every other code point: non-Hanzi ('non-hanzi'), Hanzi with no
 *           pinyin reading ('unreadable'), Hanzi whose reading has no Xiaohe
 *           encoding ('unencodable', e.g. syllabic m/ng/hm).
 * hanziCount    total Hanzi code points in text (units + skipped Hanzi).
 * practiceCount units.length.
 */
function analyze(text) {
  const input = text == null ? '' : String(text);
  const items = resolveReadings(input);
  const units = [];
  const skipped = [];
  let hanziCount = 0;

  for (const item of items) {
    if (!item.hanzi) {
      skipped.push({ char: item.char, charIndex: item.charIndex, reason: 'non-hanzi' });
      continue;
    }
    hanziCount += 1;
    if (!item.hasReading) {
      skipped.push({ char: item.char, charIndex: item.charIndex, reason: 'unreadable' });
      continue;
    }
    const unit = unitFromReading(item);
    if (!unit) {
      skipped.push({ char: item.char, charIndex: item.charIndex, reason: 'unencodable' });
      continue;
    }
    units.push(unit);
  }

  return {
    text: input,
    units,
    skipped,
    hanziCount,
    practiceCount: units.length,
  };
}

/**
 * Convenience wrapper: the text's pinyin as a space-separated token string,
 * mirroring pinyin-pro's default format (non-Hanzi tokens are kept as-is,
 * one token per code point).  Corrections are applied, so it agrees with
 * analyze().
 *
 * options.toneType: 'symbol' (default, tone marks) | 'none' | 'num'
 * (tone number appended, 0 for neutral tone).
 */
function pinyinText(text, options) {
  const input = text == null ? '' : String(text);
  let toneType = 'symbol';
  if (typeof options === 'string') {
    toneType = options;
  } else if (options && typeof options === 'object' && typeof options.toneType === 'string') {
    toneType = options.toneType;
  }
  if (toneType !== 'none' && toneType !== 'num') toneType = 'symbol';

  const items = resolveReadings(input);
  const tokens = [];
  for (const item of items) {
    if (!item.hanzi || !item.hasReading) {
      tokens.push(item.char);
      continue;
    }
    if (toneType === 'symbol') {
      tokens.push(item.pinyin);
    } else {
      const plain = stripTones(item.pinyin);
      tokens.push(toneType === 'none' ? plain : plain + toneNumber(item.pinyin));
    }
  }
  return tokens.join(' ');
}

/* ------------------------------------------------------------------ */
/* Global export                                                       */
/* ------------------------------------------------------------------ */

const api = {
  version: VERSION,
  syllableToCode,
  charToCode,
  analyze,
  pinyin: pinyinText,
};

const root = typeof window !== 'undefined'
  ? window
  : (typeof globalThis !== 'undefined' ? globalThis : this);
root.XHPinyin = api;
