/*
 * Xiaohe Shuangpin (小鹤双拼) mapping tables and syllable parser.
 *
 * Authoritative rules:
 *   - 看云 小鹤音形 official docs, 双拼方案: https://www.kancloud.cn/yphy/xhyx/2092632
 *   - Rime rime-double-pinyin double_pinyin_flypy.schema.yaml:
 *     https://github.com/rime/rime-double-pinyin/blob/master/double_pinyin_flypy.schema.yaml
 *   - 小鹤音形 10.9c single-character code table (cross-check; see docs):
 *     https://github.com/jqtmviyu/flypy
 *
 * Canonical ü policy (confirmed against the official 10.9c code table):
 *   - After j/q/x/y, ü is written u and is keyed U: 居 ju, 去 qu, 需 xu, 鱼 yu.
 *     (yv/jv/qv/xv are accepted on input as compatibility aliases only.)
 *   - After n/l, ü is keyed V: 女 nü → nv, 绿 lü → lv; 略 lüe → lt.
 *   - üe/üan/ün (jue/yue, juan/yuan, jun/yun) are keyed T/R/Y as usual.
 * So a canonical final "u" means key u; a canonical final "ü" only occurs
 * after n/l and means key v. The public API never exposes "v" as a final.
 */

/** 23 initials → key on the keyboard. zh/ch/sh use v/i/u; y and w are initials. */
export const INITIAL_KEYS = Object.freeze({
  b: 'b', p: 'p', m: 'm', f: 'f',
  d: 'd', t: 't', n: 'n', l: 'l',
  g: 'g', k: 'k', h: 'h',
  j: 'j', q: 'q', x: 'x',
  zh: 'v', ch: 'i', sh: 'u',
  r: 'r', z: 'z', c: 'c', s: 's',
  y: 'y', w: 'w',
});

/** Single-letter initial candidates (excluding the zh/ch/sh digraphs). */
const SINGLE_INITIALS = 'bpmfdtnlgkhjqxrzcsyw';

/**
 * 34 canonical finals → key. Shared keys:
 *   r: uan / üan      t: üe (spelled ue or üe)   y: un / ün
 *   o: o / uo         s: ong / iong              k: ing / uai
 *   l: iang / uang    x: ia / ua                 v: ui / ü (ü only after n/l)
 * j/q/x/y + ü is official keyed U (居 ju, 去 qu, 需 xu, 鱼 yu), i.e. final "u".
 * "er" is not one of the 34 single-key finals: it is encoded as the
 * zero-initial code "er" and is handled by ZERO_INITIAL_CODES below.
 */
export const FINAL_KEYS = Object.freeze({
  a: 'a', o: 'o', e: 'e', i: 'i', u: 'u', 'ü': 'v',
  ai: 'd', ei: 'w', ui: 'v', ao: 'c', ou: 'z', iu: 'q',
  ie: 'p', 'üe': 't',
  an: 'j', en: 'f', in: 'b', un: 'y', 'ün': 'y',
  ang: 'h', eng: 'g', ing: 'k', ong: 's',
  ia: 'x', iao: 'n', ian: 'm', iang: 'l', iong: 's',
  ua: 'x', uo: 'o', uai: 'k', uan: 'r', uang: 'l', 'üan': 'r',
});

/**
 * Zero-initial syllables → the two keys actually typed.
 *   a/o/e      → double the letter (aa/oo/ee)
 *   ai/ei/ao/ou/an/en/er → unchanged two-letter pinyin (ai/ei/ao/ou/an/en/er)
 *   ang/eng    → first letter + final key (ah/eg)
 * For zero-initial results initialKey is the first letter (the placeholder
 * "initial") and finalKey is the second key actually pressed, so that
 * code === initialKey + finalKey always holds.
 */
export const ZERO_INITIAL_CODES = Object.freeze({
  a: 'aa', o: 'oo', e: 'ee',
  ai: 'ai', ei: 'ei', ao: 'ao', ou: 'ou',
  an: 'an', en: 'en', er: 'er',
  ang: 'ah', eng: 'eg',
});

/**
 * Rime double_pinyin_flypy compatibility spellings for two-letter zero
 * initials (its algebra derives aai→ad etc.). These are accepted on input
 * only and canonicalize to the official 看云 spellings ai/ei/ao/ou/an/en.
 */
export const RIME_ZERO_ALIASES = Object.freeze({
  ad: 'ai', ew: 'ei', ac: 'ao', oz: 'ou', aj: 'an', ef: 'en',
});

/** Tone-marked vowels → base vowel (used for pinyinPlain and normalization). */
const TONE_CHARS = Object.freeze({
  'ā': 'a', 'á': 'a', 'ǎ': 'a', 'à': 'a',
  'ē': 'e', 'é': 'e', 'ě': 'e', 'è': 'e',
  'ī': 'i', 'í': 'i', 'ǐ': 'i', 'ì': 'i',
  'ō': 'o', 'ó': 'o', 'ǒ': 'o', 'ò': 'o',
  'ū': 'u', 'ú': 'u', 'ǔ': 'u', 'ù': 'u',
  'ǖ': 'ü', 'ǘ': 'ü', 'ǚ': 'ü', 'ǜ': 'ü',
  'ń': 'n', 'ň': 'n', 'ǹ': 'n', 'ḿ': 'm',
  'ê': 'e', 'ế': 'e', 'ề': 'e', 'ể': 'e', 'ễ': 'e', 'ệ': 'e',
});

const COMBINING_TONES = /[\u0300\u0301\u0304\u030C\u0306\u0302]/g;
const COMBINING_ALL = /[\u0300-\u036f]/g;

/**
 * Strip tone marks from pinyin and return lowercase plain pinyin.
 * Preserves ü (not v), maps syllabic nasals ń/ň/ǹ/ḿ and ê to plain letters.
 * Accepts decomposed input as well (NFC is applied first when available).
 */
export function stripTones(pinyin) {
  let s = String(pinyin == null ? '' : pinyin).toLowerCase();
  if (typeof s.normalize === 'function') {
    try { s = s.normalize('NFC'); } catch (_e) { /* ignore */ }
  }
  let out = '';
  for (const ch of s) {
    const mapped = TONE_CHARS[ch];
    out += mapped === undefined ? ch : mapped;
  }
  out = out.replace(COMBINING_TONES, '');
  // Decomposed "u" + diaeresis that NFC could not compose.
  out = out.replace(/u\u0308/g, 'ü').replace(/U\u0308/g, 'ü');
  out = out.replace(COMBINING_ALL, '');
  return out;
}

/**
 * Return the tone number of a tone-marked syllable. 0 means neutral tone
 * (matching pinyin-pro's `num` convention).
 */
export function toneNumber(pinyin) {
  const s = String(pinyin == null ? '' : pinyin);
  if (/[āēīōūǖ]/.test(s) || s.includes('\u0304')) return 1;
  if (/[áéíóúǘńḿế]/.test(s) || s.includes('\u0301')) return 2;
  if (/[ǎěǐǒǔǚňểễ]/.test(s) || s.includes('\u030C')) return 3;
  if (/[àèìòùǜǹềệ]/.test(s) || s.includes('\u0300')) return 4;
  return 0;
}

/**
 * Normalize an arbitrary pinyin string to canonical orthographic plain pinyin:
 * lowercase, no tone marks/numbers, ü spelled "ü", j/q/x/y + ü written with u,
 * "nue"/"lue" treated as "nüe"/"lüe", "v" and "u:" accepted for ü.
 * Returns null when the input cannot be a pinyin syllable.
 */
export function normalizePinyin(input) {
  if (typeof input !== 'string') return null;
  let s = input.trim();
  if (!s) return null;
  s = s.replace(/\s+/g, '');
  s = s.replace(/[0-5]$/, '');
  s = stripTones(s);
  s = s.replace(/u:/g, 'ü').replace(/v/g, 'ü').replace(/ê/g, 'e');
  if (!/^[a-zü]+$/.test(s)) return null;
  // Rime flypy's derived zero-initial spellings are aliases only.
  if (hasOwn(RIME_ZERO_ALIASES, s)) s = RIME_ZERO_ALIASES[s];
  // Orthodox spelling: j/q/x/y + ü is written with u.
  s = s.replace(/^([jqxy])ü/, '$1u');
  // "nue"/"lue" have no u-reading in Mandarin; accept the common ASCII form.
  s = s.replace(/^([nl])ue$/, '$1üe');
  return s;
}

const hasOwn = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);

/**
 * Parse normalized orthographic plain pinyin into Xiaohe information.
 * Returns { initial, initialKey, final, finalKey, code, zeroInitial, initialKind } | null.
 *
 * `code` is always exactly two lowercase letters and equals initialKey+finalKey.
 * `initialKind` is "zero" | "single" | "digraph".
 * For zero-initial syllables `initial` is "" and `initialKey` is the first
 * key (the placeholder initial a/e/o), while `finalKey` is the key actually
 * pressed second; e.g. 爱 ai → initialKey "a", finalKey "i", code "ai";
 * 昂 ang → initialKey "a", finalKey "h", code "ah"; 儿 er → "e"+"r".
 * For y/w syllables the initial is y/w and the remainder is the final
 * (e.g. 要 yao → y + ao → "yc", 月 yue → y + üe → "yt").
 * For j/q/x/y + ü the official code uses the U key: 居 ju → "ju",
 * 去 qu → "qu", 需 xu → "xu", 鱼 yu → "yu"; the final is "u" (finalKey "u").
 */
export function parseSyllable(normalized) {
  if (typeof normalized !== 'string' || !normalized) return null;

  let initial = '';
  let rest = normalized;
  if (normalized.startsWith('zh') || normalized.startsWith('ch') || normalized.startsWith('sh')) {
    initial = normalized.slice(0, 2);
    rest = normalized.slice(2);
  } else if (SINGLE_INITIALS.includes(normalized[0])) {
    initial = normalized[0];
    rest = normalized.slice(1);
  }

  if (!initial) {
    if (!hasOwn(ZERO_INITIAL_CODES, normalized)) return null;
    const code = ZERO_INITIAL_CODES[normalized];
    return {
      initial: '',
      initialKey: code[0],
      final: normalized,
      finalKey: code[1],
      code,
      zeroInitial: true,
      initialKind: 'zero',
    };
  }

  let final = rest;
  if (initial === 'j' || initial === 'q' || initial === 'x' || initial === 'y') {
    // Official canonical code: ju/qu/xu/yu keep the U key. Only the written
    // "ue/uan/un" spellings are canonicalized to üe/üan/ün (keys t/r/y).
    if (final === 'ue') final = 'üe';
    else if (final === 'uan') final = 'üan';
    else if (final === 'un') final = 'ün';
    // final === 'u' stays 'u' → key u (official yu/ju/qu/xu).
  } else if (initial === 'n' || initial === 'l') {
    // nüe/lüe; "nue"/"lue" have already been normalized, kept for safety.
    if (final === 'ue') final = 'üe';
  }

  if (final.includes('ü') && !(initial === 'n' || initial === 'l' || initial === 'j' || initial === 'q' || initial === 'x' || initial === 'y')) {
    return null;
  }
  if (!hasOwn(FINAL_KEYS, final)) return null;

  const initialKey = INITIAL_KEYS[initial];
  const finalKey = FINAL_KEYS[final];
  return {
    initial,
    initialKey,
    final,
    finalKey,
    code: initialKey + finalKey,
    zeroInitial: false,
    initialKind: initial.length === 2 ? 'digraph' : 'single',
  };
}

/**
 * Convenience: normalize + parse. Returns { pinyin, ...parseResult } or null.
 */
export function syllableInfo(pinyin) {
  const normalized = normalizePinyin(pinyin);
  if (!normalized) return null;
  const parsed = parseSyllable(normalized);
  if (!parsed) return null;
  return { pinyin: normalized, ...parsed };
}

/** True for a Hanzi code point (BMP + Ext A/B–H + compatibility + 〇). */
export function isHanziChar(char) {
  if (!char) return false;
  const cp = char.codePointAt(0);
  if (cp === undefined) return false;
  if (cp === 0x3007) return true; // 〇
  if (cp >= 0x3400 && cp <= 0x4dbf) return true; // CJK Ext A
  if (cp >= 0x4e00 && cp <= 0x9fff) return true; // CJK Unified Ideographs
  if (cp >= 0xf900 && cp <= 0xfaff) return true; // CJK Compatibility Ideographs
  if (cp >= 0x20000 && cp <= 0x323af) return true; // Ext B–I + Compat Supplement
  return false;
}
