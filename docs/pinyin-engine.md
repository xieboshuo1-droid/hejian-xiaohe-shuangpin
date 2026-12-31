# 小鹤双拼 Pinyin Engine — API, mapping, provenance, tests

| | |
|---|---|
| **Deliverable** | [`assets/js/pinyin-engine.js`](../assets/js/pinyin-engine.js) — self-contained classic-script IIFE exposing `window.XHPinyin` |
| **Version** | `XHPinyin.version === "1.0.0"` |
| **Bundle** | **483,565 bytes** (472.2 KiB), gzip -9 **154,440 bytes** (150.8 KiB), ASCII-only, no BOM, no source map |
| **SHA-256** | `c14fba8ba716200cd1e3020b46c0829d45e9d3b37f8b913b7fc2da7d1f1e90f7` |
| **Build inputs** | `pinyin-pro@3.29.5` (bundled, MIT), `esbuild@0.28.2` (build-time only), Node `v24.21.0` |
| **Tests** | [`tests/pinyin-engine.test.mjs`](../tests/pinyin-engine.test.mjs) — **30/30 passed**; Rime 422/422; authoritative vectors 624 entries / 0 mismatches |
| **Browser check** | Loaded from `file://` in headless Edge with networking disabled: PASS (0 non-file requests, 0 console errors) |
| **Mapping spec** | [`docs/xiaohe-spec.md`](./xiaohe-spec.md) + [`tests/xiaohe-vectors.json`](../tests/xiaohe-vectors.json) (mapping-researcher) — engine validated against all vectors |
| **Build workspace** | [`tools/pinyin-build/`](../tools/pinyin-build/README.md) |

---

## 1. Quick start

```html
<!-- classic script; relative to the app root, works offline from file:// -->
<script src="assets/js/pinyin-engine.js"></script>
<script>
  const r = window.XHPinyin.analyze('小鹤双拼，让每个音节只需两键。');
  // r.units[0] → { char:'小', charIndex:0, pinyin:'xiǎo', pinyinPlain:'xiao',
  //               initial:'x', final:'iao', initialKey:'x', finalKey:'n',
  //               code:'xn', zeroInitial:false }
  // r.units.map(u => u.code) → ['xn','he','ul','pb','rh','mw','ge','yb','jp','vi','xu','ll','jm']
  // r.skipped → [{char:'，',charIndex:4,reason:'non-hanzi'}, {char:'。',charIndex:14,reason:'non-hanzi'}]
</script>
```

On load the script only attaches `window.XHPinyin`. It makes **no** network, DOM,
`fetch`/XHR, `TextEncoder`, timer or storage calls, needs no external files, and
is pure ASCII so `file://` decoding cannot depend on the page encoding. All
pinyin-pro dictionary data is inside the bundle.

```js
XHPinyin.version                       // "1.0.0"
XHPinyin.syllableToCode(pinyin)        // syllable → keys/code, or null
XHPinyin.charToCode(char, options?)    // Hanzi → reading + code, or null
XHPinyin.analyze(text)                 // whole-text units + skipped + counts
XHPinyin.pinyin(text, options?)        // convenience tone-marked string
```

---

## 2. API reference

All result objects are plain JSON-serializable objects. `code` is always exactly
two lowercase letters `a–z`, and **`code === initialKey + finalKey` for every
result** (including zero-initial syllables).

### 2.1 `syllableToCode(pinyin)` → object | `null`

```ts
{
  pinyin: string,       // normalized orthographic plain pinyin, lowercase, no tones, "ü" kept
  initial: string,      // "zh" | "ch" | "sh" | single letter | "" (zero initial)
  final: string,        // canonical final name (see §3); whole syllable for zero-initial
  initialKey: string,   // key 1
  finalKey: string,     // key 2 actually pressed
  code: string,         // initialKey + finalKey
  zeroInitial: boolean,
  initialKind: "zero" | "single" | "digraph"
}
```

- **Input normalization**: case-insensitive; tone marks (`xiǎo`) and trailing tone
  digits `0–5` (`xiao3`) accepted; `ü`, `v` and `u:` all mean ü; internal
  whitespace is ignored; `ê` falls back to `e`; `nue`/`lue` are accepted as
  `nüe`/`lüe`; `jv/qv/xv/yv` are accepted as `ju/qu/xu/yu`; Rime's derived
  zero-initial spellings `ad/ew/ac/oz/aj/ef` are accepted as `ai/ei/ao/ou/an/en`.
  All aliases canonicalize to the official output (§3.4).
- **`pinyin`** is the normalized *orthographic* spelling: `jū → "ju"`,
  `yú → "yu"`, `nǚ → "nü"`, `lüè → "lüe"`, `yuè → "yue"`, `XIAO3 → "xiao"`.
- **`final`** is the canonical final-table name: `ju/yu` → `"u"` (official U key),
  `nü/lü` → `"ü"` (V key), `yue` → `"üe"`, `yuan` → `"üan"`, `yun` → `"ün"`,
  `ye` → `"e"`, `yao` → `"ao"`, `yong` → `"ong"`, `wai` → `"ai"`, `wo` → `"o"`,
  `wu` → `"u"`, zero-initial `ang` → `"ang"` (whole syllable).
- **`initialKind`**: `"digraph"` for `zh/ch/sh`, `"single"` for the other 20
  letter initials (including `y` and `w`), `"zero"` for zero initials.
- **Zero-initial key convention (agreed with lead & mapping-researcher):**
  `initial` is `""`, `initialKey` is the **first pressed key** (`a`/`e`/`o`),
  `finalKey` is the **literal second pressed key** (`ai→i`, `ao→o`, `an→n`,
  `er→r`, `ang→h`, `eng→g`, `a→a`, `o→o`, `e→e`), and `code = initialKey +
  finalKey`. `final` is the whole syllable. Note that for zero-initial syllables
  `finalKey` is **not** `FINAL_KEYS[final]` (e.g. 爱 `ai`: `finalKey "i"`, while
  the ai final key is `d`); `zeroInitial: true` marks this. The app uses `code`
  for expected keys and `zeroInitial` for step labels.
- **`null`** for anything not an encodable Mandarin syllable: `m`, `n`, `ng`,
  `hm`, `hng`, `eh`, empty/non-string input, junk such as `xyz`, `hello`, `v`,
  `ü`, `b`, `zh`, `jx`, or input with a non-letter character. It never throws.
  `syllableToCode('ê')` returns the graceful fallback `e → "ee"`; `yo` → `"yo"`;
  `lo` → `"lo"`; `er` → `"er"` (zero-initial; `er` has no final key).
- `y`/`w` are initials; the orthographic remainder is the final: 要 `yao → y + ao
  → "yc"`, 月 `yue → y + üe → "yt"`, 外 `wai → w + ai → "wd"` (not `wk`), 我 `wo →
  "wo"`, 五 `wu → "wu"`, 一 `yi → "yi"`.
- **Official `ü` policy**: after `j/q/x/y`, ü is written `u` and keyed **U**:
  居 `ju → "ju"`, 去 `qu → "qu"`, 需 `xu → "xu"`, 鱼 `yu → "yu"`. After `n/l`,
  ü is keyed **V**: 女 `nü → "nv"`, 绿 `lü → "lv"`, 略 `lüe → "lt"`. `üe/üan/ün`
  are keyed T/R/Y: `jue "jt"`, `juan "jr"`, `jun "jy"`.
- **Rare/dialectal syllables** are computed structurally by the same rules when
  they are not m/n/ng-type nasal interjections (e.g. `biang "bl"`, `rua "rx"`);
  they are outside the official 412-prefix inventory and not required by core
  tests.

### 2.2 `charToCode(char, options?)` → object | `null`

```ts
{
  char: string,         // the Hanzi (first code point)
  pinyin: string,       // tone-marked display pinyin (corrections applied)
  pinyinPlain: string,  // tone-stripped orthographic pinyin (ü kept)
  initial, final, initialKey, finalKey, code, zeroInitial  // as in analyze() units
}
```

- **Default**: resolves the character's default reading through the same
  context/correction pipeline as `analyze()` on the single character:
  `charToCode('乐') → lè/le`, `charToCode('长') → cháng/ih`,
  `charToCode('地') → dì/di`, `charToCode('得') → dé/de`,
  `charToCode('着') → zhe/ve`, `charToCode('了') → liǎo/ln`,
  `charToCode('和') → hé/he`, `charToCode('都') → dōu/dz`,
  `charToCode('嗯') → en/en`, `charToCode('咯') → lo/lo`.
- **`options.context`** (`string`): resolve in that text, e.g.
  `charToCode('乐', { context: '音乐' }) → yuè/yt`,
  `charToCode('行', { context: '银行' }) → háng/hh`,
  `charToCode('长', { context: '长大' }) → zhǎng/vh`,
  `charToCode('地', { context: '慢慢地走' }) → de/de`,
  `charToCode('得', { context: '我得走了' }) → děi/dw`.
- **`options.index`** (`number`, UTF-16 index into the context): selects the unit
  at that index, e.g. `charToCode('乐', { context: '音乐', index: 1 })`. Without
  `index` the first unit whose `char` matches is used. If the context has no
  usable occurrence, a single-character call falls back to the isolated reading.
- **`options.reading`** (`string`): explicit syllable override, e.g.
  `charToCode('乐', { reading: 'yuè' }) → yuè/yt`,
  `charToCode('女', { reading: 'nǚ' }) → nǚ/nv`; invalid reading → `null`.
- **Multi-character `char` string**: treated as context and returns its first
  Hanzi unit (`charToCode('长得很高') → 长 zhǎng/vh`; `charToCode('银行') → 银
  yín/yb`). Pass a single char plus `options.context` to select a later char.
- **`null`** for non-Hanzi (`A`, `1`, punctuation, emoji), unreadable Hanzi
  (`㐀`, `𠀀`), empty strings, and non-strings. Never throws.
- Note: `charToCode('曾') → céng/cg` and `charToCode('还') → hái/hd` are the
  default readings; the vectors' 曾 `zēng` / 还 `huán` entries are syllable
  vectors (pinyin given explicitly), not char-level assertions. Use context or
  `{ reading }` to force the other reading.

### 2.3 `analyze(text)` → analysis object

```ts
{
  text: string,                 // original text (non-string coerced; null/undefined → "")
  units: [{
    char: string,               // one Hanzi code point
    charIndex: number,          // UTF-16 index into the original JS string
    pinyin: string,             // tone-marked display pinyin (corrections applied)
    pinyinPlain: string,        // tone-stripped lowercase pinyin, "ü" kept
    initial, final, initialKey, finalKey, code, zeroInitial
  }],
  skipped: [{ char, charIndex, reason }],
  hanziCount: number,           // all Hanzi code points = units + skipped Hanzi
  practiceCount: number         // units.length
}
```

- **Whole-text context**: `analyze` runs pinyin-pro once over the full text
  (`type: 'all'`), so polyphones resolve from whole-text segmentation
  (`音乐` vs `快乐`, `银行` vs `行走`, `长大` vs `长度`, `归还` vs `还是`,
  `数学` vs `数一数`, `传记` vs `传说`, `朝阳` vs `朝代`, `重要` vs `重复`, …).
  The curated corrections layer (§4) is then applied per character index.
- **`charIndex`** is the **UTF-16 code-unit index** in the original JS string
  (identical to `String.prototype.indexOf` indexing). For BMP Hanzi it is the
  usual character index; an astral Hanzi such as `𠀀` is one unit/skipped entry
  whose `char` is the 2-code-unit surrogate pair and whose `charIndex` is its
  start. Every code point in `text` appears exactly once in `units` or
  `skipped`, in order: `units.length + skipped.length === [...text].length`.
  (`units` are strictly ordered by `charIndex`; no index appears in both.)
- **`units`** contains only Hanzi with a valid 2-key code. `pinyin` is display
  pinyin with tone marks; `pinyinPlain` is the tone-stripped orthographic form
  (`小 → "xiao"`, `女 → "nü"`, `鱼 → "yu"`, `月 → "yue"`). The final derived
  final keys follow §3.
- **`skipped`** contains every other code point, with stable reason tokens:
  - `"non-hanzi"` — punctuation, whitespace/newlines, Latin letters, digits,
    emoji, control/zero-width characters, combining marks, `々`, etc.;
  - `"unreadable"` — a Hanzi code point for which pinyin-pro has no reading
    (e.g. `㐀` Ext-A, `𠀀` Ext-B, `䀹`); counted in `hanziCount` but not
    `practiceCount`;
  - `"unencodable"` — a Hanzi whose pinyin reading has no Xiaohe encoding
    (syllabic nasal readings such as `ng`/`m`/`hm`; reachable in principle, see
    §5). `嗯`/`呣` are overridden to `en`/`mu` and are therefore units.
- **`hanziCount`** counts Hanzi code points (units + skipped unreadable/
  unencodable Hanzi); **`practiceCount`** is `units.length`. For ordinary text
  with only common Hanzi they are equal.
- **Hanzi detection** uses Unicode ranges: CJK Ext A (U+3400–4DBF), Unified
  Ideographs (U+4E00–9FFF), Compatibility Ideographs (U+F900–FAFF), Ext B–I +
  Compat Supplement (U+20000–323AF), and `〇` U+3007. It does not rely on
  pinyin-pro's `isZh` (so e.g. `〇` is a Hanzi unit `líng/lk`, while `々` is
  skipped as `non-hanzi`, and Ext-A chars without readings are skipped as
  `unreadable` rather than silently treated as non-Hanzi).
- **Input coercion**: `null`/`undefined` → `""`; other non-strings → `String(x)`.
  Empty/whitespace/punctuation-only text returns empty units with the
  corresponding skipped entries. Never throws for any string (lone surrogates,
  ZWJ, BOM, combining marks, NUL and control chars are handled).
- **Traditional Chinese** is supported through pinyin-pro (e.g. `漢語 → hàn yǔ`,
  `臺灣 → tái wān`).
- **Erhua**: pinyin-pro does not merge `儿` into the preceding syllable; each
  `儿`/`儿化` is its own zero-initial `er` unit (`花儿 → huā ér → "hx er"`). This
  is consistent with pinyin-pro and with treating every Hanzi as a practice
  unit; see §7.

### 2.4 `pinyin(text, options?)` → string

Convenience wrapper producing a **space-separated token string** in the same
format as pinyin-pro's default output: one token per Unicode code point, Hanzi →
reading, non-Hanzi → the character itself; corrections are applied, so it agrees
with `analyze()` (`pinyin('长得很高') === 'zhǎng de hěn gāo'`).

- `options.toneType`: `"symbol"` (default; tone marks), `"none"` (plain),
  `"num"` (tone number appended, `0` for neutral tone — pinyin-pro convention).
  Also accepts a bare string (`'none'`); unknown values fall back to `"symbol"`.
- `toneType: "num"` examples: `pinyin('小鹤双拼，让每个音节只需两键。',
  { toneType: 'num' })` → `"xiao3 he4 shuang1 pin1 ， rang4 mei3 ge4 yin1 jie2
  zhi3 xu1 liang3 jian4 。"` (`只` is corrected to `zhǐ`).
- Hanzi without a reading, and all non-Hanzi, are emitted as the raw character.
  Unencodable-but-readable Hanzi (e.g. bare `呣` before overrides) keep their
  pinyin. Empty input → `""`.
- Multi-code-point non-Hanzi (a space, an emoji, `A`) are individual tokens:
  `pinyin('A B') === 'A   B'` (A, space, B separated by one space each), matching
  pinyin-pro's token spacing. For aligned per-character data use `analyze()`.

### 2.5 `version`

`XHPinyin.version` is `"1.0.0"`. The bundle banner records the bundled
pinyin-pro version. The API is intentionally limited to the five members above
(no `_debug`, no globals other than `window.XHPinyin`).

---

## 3. Canonical mapping

Canonical rules follow the official 小鹤音形 10.9c code table, 看云「小鹤入门 1.1 /
双拼方案」, and the Rime `double_pinyin_flypy` algebra. Mapping-researcher's
[`docs/xiaohe-spec.md`](./xiaohe-spec.md) is the authoritative long-form
reference; this section is the engine-facing summary.

### 3.1 Initials (23)

| key | initials | key | initials | key | initials |
|---|---|---|---|---|---|
| b | b | k | k | u | **sh** |
| p | p | h | h | r | r |
| m | m | j | j | z | z |
| f | f | q | q | c | c |
| d | d | x | x | s | s |
| t | t | **v** | **zh** | y | y (initial) |
| n | n | **i** | **ch** | w | w (initial) |
| l | l | g | g | | |

`y` and `w` are initials; the orthographic remainder is keyed as a final. A
Hanzi with no initial in the 23-initial list is zero-initial.

### 3.2 Finals (34 keyed + `er` special)

| key | finals | key | finals | key | finals |
|---|---|---|---|---|---|
| a | a | j | an | s | ong / iong |
| o | o / uo | k | ing / uai | d | ai |
| e | e | l | iang / uang | f | en |
| i | i | z | ou | g | eng |
| u | u | x | ia / ua | h | ang |
| v | ui / ü (after n/l only) | c | ao | b | in |
| q | iu | n | iao | m | ian |
| w | ei | r | uan / üan | y | un / ün |
| p | ie | t | üe (written `ue` after j/q/x/y) | | |

Every key `a–z` is a final key. `er` has **no key**: it is zero-initial-only and
encodes as `er` (e + r pressed keys). The official keycaps print `r=uan`,
`y=un`, `t=ue/üe`; the phonological coverage is `uan/üan`, `un/ün`, `üe/ue`.

### 3.3 Zero-initial (12)

| syllable | pressed keys | code | finalKey note |
|---|---|---|---|
| a | a + a | `aa` | `a` |
| o | o + o | `oo` | `o` |
| e | e + e | `ee` | `e` |
| ai | a + i | `ai` | `i` (not the ai key `d`) |
| ei | e + i | `ei` | `i` |
| ao | a + o | `ao` | `o` |
| ou | o + u | `ou` | `u` |
| an | a + n | `an` | `n` |
| en | e + n | `en` | `n` |
| er | e + r | `er` | `r` (no final key; special) |
| ang | a + h | `ah` | `h` |
| eng | e + g | `eg` | `g` |

Official two-letter spellings (`ai/ei/ao/ou/an/en`) are canonical; Rime's derived
`ad/ew/ac/oz/aj/ef` are accepted on input only. `爱=ai`, `安=an`, `昂=ah`,
`而=er`, `鞥=eg` are covered in tests.

### 3.4 `ü` policy and the canonical-vs-alias resolution

**Task brief vs official table — resolved.** The initial task brief said
`鱼/雨 yu→yv` and `ju/qu/xu/yu → jv/qv/xv/yv`. mapping-researcher's evidence from
the official 小鹤音形 10.9c code table and 看云/整体认读音节 tables, independently
confirmed here, is that the **official canonical codes are `yu`, `ju`, `qu`,
`xu`** (second key **U**); `yv/jv/qv/xv` are only compatibility aliases accepted
by Rime/Sogou/WeChat. The lead decided the engine must emit the official codes.
The engine therefore outputs:

| reading | final | key 2 | canonical code | accepted input aliases |
|---|---|---|---|---|
| 居/句 `ju` | `u` | u | `ju` | `jv`, `jü` |
| 去 `qu` | `u` | u | `qu` | `qv`, `qü` |
| 需 `xu` | `u` | u | `xu` | `xv`, `xü` |
| 鱼/雨/与/玉/语 `yu` | `u` | u | `yu` | `yv`, `yü` |
| 女 `nü` | `ü` | v | `nv` | `nv`, `nü` |
| 绿/旅 `lü` | `ü` | v | `lv` | `lv`, `lü` |
| 略 `lüe` | `üe` | t | `lt` | `lve`, `lüe`, `lue` |
| 虐 `nüe` | `üe` | t | `nt` | `nve`, `nüe`, `nue` |
| 月/约/越 `yue` | `üe` | t | `yt` | `yve`, `yüe` |
| 元/远/原 `yuan` | `üan` | r | `yr` | `yvan`, `yüan` |
| 云/运 `yun` | `ün` | y | `yy` | `yvn`, `yün` |
| 军/君 `jun` | `ün` | y | `jy` | `jvn`, `jün` |
| 学/雪 `xue` | `üe` | t | `xt` | `xve`, `xüe` |
| 觉/决/缺 `jue/que` | `üe` | t | `jt`/`qt` | `jve`/`qve` |

Independent verification performed for this engine (beyond the spec):

- Official 小鹤音形 10.9c derived tables (`jqtmviyu/flypy`, extracted from official
  10.9c): 鱼 `yuda`, 玉 `yuwd`, 语 `yuyk`, 句 `jubk`, 去 `quts`, 需 `xuye`, 雪
  `xtye`, 决 `jtdg`, 君 `jyyk`, 原 `yrix`, 员 `yrkr`, 远 `yrze`, 要 `ycxn`, 有
  `yzuo`, 外 `wdxb`, 文 `wfwx`, 为 `wwdd`, 英 `ykcy`, 女 `nvv`, 绿 `lvsu`, 略
  `ltt`; **0** single-char codes with prefix `jv/qv/xv/yv`; `lü = lv` confirmed by
  氯 `lvqu`, 虑 `lvhx`, 铝 `lvjk`; 嗯 `enk`/`enkx` confirms `嗯 → en`.
- Rime algebra: `luna_pinyin` dictionary spellings are `ju/qu/xu/yu` and
  `nv/lve`; its `xform` rules map them to `ju/qu/xu/yu`, `nv`, `lt` — the
  `derive/^([jqxy])u$/$1v/` rule only *adds* `jv/qv/xv/yv` as aliases.
- `tests/xiaohe-vectors.json`: 477 syllable + 12 zero-initial + 133 tricky + 289
  final examples all validate against the engine (0 mismatches), including
  `codeAliases` (`yv`, `jv`, `qv`, `xv`, `ad`, `ew`, `ac`, `oz`, `aj`, `ef`).
- Rime cross-check: 422/422 luna_pinyin syllables agree with the Rime flypy
  `xform` algebra when the official zero-initial and `ju/qu/xu/yu` primary
  spellings are used (§6).

### 3.5 `y`/`w` tricky cases (required)

| Hanzi | pinyin | initial | final | code | | Hanzi | pinyin | initial | final | code |
|---|---|---|---|---|---|---|---|---|---|---|
| 也/夜 | ye | y | e | `ye` | | 外 | wai | w | ai | `wd` |
| 要 | yao | y | ao | `yc` | | 万 | wan | w | an | `wj` |
| 有 | you | y | ou | `yz` | | 王 | wang | w | ang | `wh` |
| 眼 | yan | y | an | `yj` | | 文 | wen | w | en | `wf` |
| 样 | yang | y | ang | `yh` | | 翁 | weng | w | eng | `wg` |
| 用 | yong | y | ong | `ys` | | 为 | wei | w | ei | `ww` |
| 我 | wo | w | o | `wo` | | 五 | wu | w | u | `wu` |
| 一 | yi | y | i | `yi` | | 英 | ying | y | ing | `yk` |
| 鱼/雨 | yu | y | u | `yu` | | 月 | yue | y | üe | `yt` |
| 元 | yuan | y | üan | `yr` | | 云 | yun | y | ün | `yy` |
| 爱 | ai | — | ai | `ai` | | 安 | an | — | an | `an` |
| 昂 | ang | — | ang | `ah` | | 鸭 | ya | y | a | `ya` |
| 挖 | wa | w | a | `wa` | | 哟 | yo | y | o | `yo` |

`wai → wd` (not `wk`), `yu → yu` (not `yv`), `wo → wo`, `wu → wu`, `yi → yi` are
explicitly tested.

---

## 4. Polyphone and context handling

1. **Whole-text pinyin-pro pass.** `analyze(text)` calls pinyin-pro once with
   `{ type: 'all' }` on the complete text. It returns one entry per code point
   (non-Hanzi included), which is aligned back to the original string by
   `origin.length` (UTF-16 code units). This preserves pinyin-pro's contextual
   polyphone resolution and its neutral-tone/tone-sandhi display
   (`一`/`不` sandhi, `了/着/的/得` neutral tones, `数一数` etc.), and never
   splits the text into sentences or per-character calls.
2. **Curated corrections layer** (`src/corrections.js`) overrides only the
   targeted character's display pinyin, first-match-wins per character index.
   The overridden reading then flows through the normal syllable parser, so the
   code is always derived from the final reading. Rules were cross-checked
   against Rime `luna_pinyin` and the official 10.9c single-char table.
   Categories:
   - **Bare-tone / tone-only fixes** (code unchanged): `教书 jiāo`, `只 zhǐ`
     adverb vs `zhī` measure word, `得` complement `de`, `地` particle `de`,
     `着`/`了`/`的`, `朝` idioms, `重` compounds, etc.
   - **Code-changing fixes**: `长` grow/elder `zhǎng` (`长高/长女/长得很高/
     校长/局长/秘书长/研究所所长/草长莺飞/此消彼长/…`) vs `cháng` (`长度/长城/
     学校长期/各有所长/一技之长/…`); `还` return `huán` (`还书/还钱/还家/
     还我/以牙还牙/…`) vs `hái`; `乐` music `yuè` (`乐手/乐声/乐迷/乐评/…`);
     `系` tie `jì` (`系鞋带/系扣子/…`); `圈` pen `juàn` (`圈养/圈舍/牛圈/…`);
     `率` lead `shuài` (`率先/率队/率众/…`); `泊` lake `pō` (`湖泊/梁山泊/…`);
     `屏` hold `bǐng` (`屏住/屏除/屏退/…`); `宿` night `xiǔ` (`一宿/半宿/整宿/…`);
     `薄` literary `bó` (`薄利多销/薄面/薄田/喷薄/…`); `传` biography `zhuàn`
     (`水浒传/左传/公羊传/谷梁传/纪传/…`); `朝` morning `zhāo`
     (`朝三暮四/朝令夕改/朝思暮想/朝霞/朝气/朝露/朝日/…`, while `朝阳/朝代/
     朝日新闻` stay `cháo`); `数` count `shǔ` (`数一数/数数/数钱/数不清/数落/
     数九/数得着/…`, `数见不鲜` → `shuò`, `数学/数据/数奇` stay `shù`);
     `行` trade/row `háng` (`行间/字里行间/行市/行帮/行贩/行栈`); `重` again
     `chóng` (`重组/重聚/重圆/重开/重制/重版/重振/重洋/重读/重写/重做/…`,
     `重读音节/重要/重任/重男轻女` stay `zhòng`); `和` (`和面/和泥 → huó`,
     `和诗/和韵/和寡 → hè`, `和牌/和了 → hú`, `应和 → hè`; `和面包/水和面/
     牛奶和面包` stay `hé`); `都` (`古都/国都/大都会 → dū`); `着`
     (`着慌/着忙 → zháo`, `穿着打扮 → zhuó`); `参差 → cēn cī`; `色`
     (`掉色/色子/褪色/落色 → shǎi`); `钻出/钻木 → zuān`; `夹岸 → jiā`;
     `便要还家 → yào…huán`; `的` (`打的 → dī`, `的卢 → dì`, `一语破的 → dì`);
     `欸` is left at pinyin-pro's default `ǎi` (edge case, not in core vectors).
   - **`得` (de / dé / děi)**: codes differ only for `děi` (`dw` vs `de`), so
     `děi` patterns are prioritized: `得亏/总得/必得/非得`, pronoun/demonstrative
     + `得` + verb (`我得走了`, `你得努力`, `我们得走了`, `这得多少钱`,
     `还得多久`, `同学们得赶紧`, `你得知道`, `你得了解`, `我得出去了`,
     `我得出国`), with exclusions for strong `dé` words (`得到/得知/得意/得分/
     得奖/得出一个结论/…`). `得分`/`得奖`-style exclusions are guarded so
     `还得分清`/`得分享` remain `děi`-eligible. Complement `得` (`跑得快`,
     `长得很高`, `高兴得很`, `跑得不快`) is displayed `de`; `不得不` stays `dé`.
     When pinyin-pro's `dé`/`de` choice differs on other complements, the code is
     unchanged (`de` either way); only display tone can differ.
   - **`地` (dì / de)**: particle `de` for AA/AABB/ABB/ABAB reduplication
     (`慢慢地`, `风轻悄悄地`, `红惨惨地`, `一个一个地`), one-character literary
     adverbs (`忽地/猛地/蓦地/霍地/倏地`), and a curated adverb/idiom list
     (`认真地`, `高兴地`, `呼朋引伴地`, `嘹亮地`, `瑟缩地`, `脚踏实地地`, …);
     place/earth words (`土地`, `目的地`, `草地`, `安全地带`) stay `dì`. Guard
     `安全地(?!带)` keeps `安全地带` (safety zone) `dì` while `安全地到达` is
     `de`.
   - **`只` (zhǐ / zhī)**: adverb `zhǐ` before verbs/auxiliaries (`只需/只有/
     只争朝夕/只此一家`), measure-word `zhī` after numerals/demonstratives
     (`一只会飞的鸟`, `两只手`, `这只鸟`) — display tone only; code `vi` both.
3. **Corrections are applied identically in `analyze`, `charToCode`, and
   `pinyin`**, so the three APIs agree. `analyze` and `charToCode` fall back to
   pinyin-pro readings whenever no rule matches.

### 4.1 Notable data-driven readings verified in tests

| input | engine output | keys |
|---|---|---|
| 小鹤双拼，让每个音节只需两键。 | xiǎo hè shuāng pīn ， ràng měi gè yīn jié zhǐ xū liǎng jiàn 。 | `xn he ul pb rh mw ge yb jp vi xu ll jm` |
| 音乐 / 快乐 | yīn yuè / kuài lè | `yb yt` / `kk le` |
| 银行 / 行走 | yín háng / xíng zǒu | `yb hh` / `xk zz` |
| 长大 / 长度 | zhǎng dà / cháng dù | `vh da` / `ih du` |
| 我们 / 只要 | wǒ men / zhǐ yào | `wo mf` / `vi yc` |
| 还是 / 归还 | hái shì / guī huán | `hd ui` / `gv hr` |
| 觉得 / 睡觉 | jué de / shuì jiào | `jt de` / `uv jn` |
| 数学 / 数一数 | shù xué / shǔ yi shǔ | `uu xt` / `uu yi uu` |
| 朝阳 / 朝代 | cháo yáng / cháo dài | `ic yh` / `ic dd` |
| 重要 / 重复 | zhòng yào / chóng fù | `vs yc` / `is fu` |
| 传记 / 传说 | zhuàn jì / chuán shuō | `vr ji` / `ir uo` |
| 干净 / 干活 | gān jìng / gàn huó | `gj jk` / `gj ho` |
| 你好 / 你好吗 | nǐ hǎo / nǐ hǎo ma | `ni hc` / `ni hc ma` |
| 薄雾 | bó wù | `bo wu` |
| 弯曲 | wān qū | `wj qu` |
| 调节 | tiáo jié | `tn jp` |
| 散步 | sàn bù | `sj bu` |
| 长得很高 | zhǎng de hěn gāo | `vh de hf gc` |
| 还书 / 还钱 | huán shū / huán qián | `hr uu` / `hr qm` |
| 湖泊 / 率先 / 乐手 | hú pō / shuài xiān / yuè shǒu | `hu po` / `uk xm` / `yt uz` |
| 水浒传 / 左传 | shuǐ hǔ zhuàn / zuǒ zhuàn | `uv hu vr` / `zo vr` |
| 朝三暮四 | zhāo sān mù sì | `vc sj mu si` |
| 喷薄 / 屏住 | pēn bó / bǐng zhù | `pf bo` / `bk vu` |
| 和面 / 和诗 | huó miàn / hè shī | `ho mm` / `he ui` |
| 嗯 / 呣 / 好咯 / 好呗 | en / mu / hǎo lo / hǎo bei | `en` / `mu` / `hc lo` / `hc bw` |
| 数见不鲜 | shuò jiàn bù xiān | `uo jm bu xm` |
| 我得走了 / 我得出国 | wǒ děi zǒu le / wǒ děi chū guó | `wo dw zz le` / `wo dw iu go` |
| 我得出一个结论 / 我得知这个消息 | wǒ dé chū yí gè jié lùn / wǒ dé zhī zhè ge xiāo xī | `de` for 得 |
| 慢慢地 / 认真地工作 | màn màn de / rèn zhēn de gōng zuò | `mj mj de` / `rf vf de gs zo` |
| 土地平旷 / 安全地带 / 目的地 | tǔ dì píng kuàng / ān quán dì dài / mù dì dì | 地 `di` |
| 古都 / 大都会 | gǔ dū / dà dū huì | `gu du` / `da du hv` |
| 参差错落 | cēn cī cuò luò | `cf ci co lo` |
| 钻木取火 / 夹岸 / 便要还家 | zuān mù qǔ huǒ / jiā àn / biàn yāo huán jiā | `zr mu qu ho` / `jx an` / `bm yc hr jx` |

The full test tables cover 42 polyphone sentences plus 118 curated correction
cases and 26 `得` cases.

---

## 5. Data provenance and licenses

### 5.1 Engine code (original)

`src/mapping.js`, `src/corrections.js`, `src/engine.js`, `build.mjs`, the test
suite and docs were written for this project (2026-12-30). The mapping tables
encode the official Xiaohe rules; the code is original. No project-level license
file was requested; the bundled third-party license is preserved below and in
the bundle banner.

### 5.2 pinyin-pro 3.29.5 (bundled, MIT)

- Package: `pinyin-pro@3.29.5`, <https://github.com/zh-lx/pinyin-pro>, MIT
  (`LICENSE`: `Copyright (c) 2022-present zh-lx`). Full MIT text is embedded in
  the generated bundle banner and is in `node_modules/pinyin-pro/LICENSE`.
- All dictionary data needed offline is bundled inside `assets/js/pinyin-engine.js`
  (esbuild tree-shakes the package to the `pinyin` API + its data).
- **Data provenance caveat (honest note):** upstream declares the package MIT
  and includes the MIT `LICENSE`; the five core dictionary files carry no
  file-level NOTICE. The maintainer states the data comes from Xinhua Dictionary
  and Zhonghua Chinese Dictionary with maintainer corrections
  ([issue #359](https://github.com/zh-lx/pinyin-pro/issues/359), closed
  2026-09-10). No file-level provenance/licence statement is available from
  upstream beyond the package MIT declaration. This is a redistribution caveat
  for any downstream product; the license text is retained and the source is
  attributed here. The optional `@pinyin-pro/data` extension dictionaries are
  **not** used.
- `pinyin-pro`'s `isZh` / `pinyin` / `origin` / `num` fields are consumed;
  its `type: 'all'` output is aligned by origin as described in §2.3.

### 5.3 Validation-only sources (not bundled, not redistributed in the app)

- **小鹤音形 10.9c official code table** (snapshot via
  <https://github.com/jqtmviyu/flypy>) — used to verify the canonical `ü` policy,
  and specific readings (`鱼 yuda`, `嗯 enkx`, `lü` via `lvqu/lvhx/lvjk`, …). The
  mapping-researcher's evidence package keeps raw snapshots under
  `tools/mapping-check/research/`. Not bundled.
- **Rime `double_pinyin_flypy` schema** (v0.18,
  <https://github.com/rime/rime-double-pinyin>) — used to verify the final/initial
  layout and the y/w/zero-initial/ü rules. The schema algebra is reimplemented in
  `tools/pinyin-build/validate-rime.mjs`; only the derived syllable→code vector
  table (`rime-flypy-vectors.json`, facts) is kept.
- **Rime `luna_pinyin` dictionary** (<https://github.com/rime/rime-luna-pinyin>) —
  independent single-character readings used for the Rime cross-check and
  spot-checking corrections. `validate-rime.mjs` downloads it on demand into
  `tools/pinyin-build/research/` (validation only; not part of the app or the
  engine; remove `research/` freely).
- **看云 official docs** — <https://www.kancloud.cn/yphy/xhyx/2092632> (双拼方案),
  <https://www.kancloud.cn/flypy/xhrm/3245086> (小鹤入门 1.1), official help
  <https://help.flypy.com/>. Cited for the zero-initial rule, layout and mnemonic.
- **`docs/xiaohe-spec.md` / `tests/xiaohe-vectors.json`** — mapping-researcher's
  authoritative spec and test vectors (2026-12-30). The engine was validated
  against all 624 vector entries; see §6.2.

### 5.4 Build-time only

- `esbuild@0.28.2` (MIT) — bundler/minifier, not shipped.
- Node `v24.21.0`, pnpm `v11.28.5` (bundled runtimes) — build/test only.
- The bundle is pure ASCII and includes no source map, no external import, and no
  runtime dependency.

### 5.5 pinyin-pro MIT license (full text)

```text
MIT License

Copyright (c) 2022-present zh-lx

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

## 6. Verification and test results

### 6.1 Engine test suite (actual output)

Command: `node tests/pinyin-engine.test.mjs` (bundled Node v24.21.0), bundle
`c14fba8b…`; run 2026-12-30.

```text
== 1. Bundle & offline classic-script sandbox ==
  ok   bundle loads in a bare VM sandbox with only window
       bundle: 483565 bytes (472.2 KiB), gzip -9 154440 bytes, load 21.2 ms
  ok   bundle is ASCII-only, no BOM, classic IIFE, offline and < 1.5 MB
  ok   public API shapes

== 2. Canonical mapping tables ==
  ok   all 34 finals map to their keys
  ok   the 34 finals cover every key a–z exactly as a 26-key layout
  ok   all 23 initials map to their keys and initialKind

== 3. y/w orthographic split, official ü policy, zero initials ==
  ok   y/w are initials and the orthographic remainder maps as a final
  ok   official ü policy: j/q/x/y + ü → U key; n/l + ü → V key; üe/üan/ün → t/r/y
  ok   zero initials: aa/oo/ee, 2-letter unchanged, ang→ah / eng→eg, er→er

== 4. Special/rare syllables, null handling and input normalization ==
  ok   er/yo/lo specials; syllabic nasals and junk return null; never throw
  ok   tone marks, tone numbers, case, ü/v/u: and whitespace normalize

== 5. Rime double_pinyin_flypy algebra cross-check ==
       Rime: 422/422 agree; excluded non-Xiaohe: eh (luna interjection spelling (誒/ㄝ)), lvan (luna spelling of 挛/孪 (luán); official code lr, Rime algebra gives lvj)
  ok   422 Rime luna_pinyin syllables agree with the Rime flypy xform algebra

== 6. Authoritative tests/xiaohe-vectors.json (mapping-researcher) ==
       vectors: 477 syllables + 12 zeroInitials + 133 tricky + 289 final examples validated, 0 mismatches
  ok   all 477 syllables, 12 zero initials and 133 tricky vectors validate (incl. aliases)

== 7. analyze() — units, charIndex, polyphones and corrections ==
  ok   analyze('小鹤双拼，让每个音节只需两键。') has exact units, charIndex and skipped
  ok   unit charIndex is the UTF-16 index into the original JS string
  ok   context polyphones resolve correctly for all listed pairs (and sentences)
  ok   single-character defaults for 都/地/得/着/了/和
  ok   curated polyphone corrections: 长/还/乐/系/圈/率/泊/屏/宿/薄/传/朝/数/教/行/重/和/着/…
  ok   得 (de / dé / děi) is resolved by context
  ok   地 (dì / de): adverbial particle vs place/earth

== 8. charToCode() ==
  ok   default readings and exact result shape
  ok   context, index, multi-character and explicit-reading options
  ok   charToCode null cases and zero-initial results

== 9. pinyin() convenience wrapper ==
  ok   default tone-marked output mirrors pinyin-pro spacing (corrections applied)
  ok   toneType none and num; options object/string; invalid toneType fallback

== 10. Robustness — empty, non-Hanzi, astral, rare, controls ==
  ok   empty string and non-string inputs do not crash
  ok   mixed text keeps charIndex exact for Hanzi and skipped non-Hanzi
  ok   astral Hanzi, combining marks, ZWSP/BOM/ZWJ and lone surrogates
  ok   rare Hanzi without readings are skipped, not dropped or crashed

== 11. Long article (1000+ Hanzi) — correctness and < 2 s ==
       analyzed 1520 JS chars / 1250 Hanzi in 7.5 ms; 1250 units, all valid codes
  ok   analyzes 1000+ Hanzi in under 2 s; every Hanzi is a unit with a valid 2-letter code

== Summary ==
  30 passed, 0 failed
  ALL TESTS PASSED
```

The long-article fixture is 2× a combined excerpt of 朱自清《春》, 刘禹锡《陋室铭》
and 陶渊明《桃花源记》 (public domain; 1,250 Hanzi, 1,520 JS chars). It asserts
all Hanzi are practiceable units, every code matches `^[a-z]{2}$`, and the
corrected readings appear: `shuǐ zhǎng qǐ lái le`, `tōu tōu de cóng tǔ lǐ zuān
chū lái`, `wēng wēng de nào zhe`, `hū péng yǐn bàn de mài nòng`, `liáo liàng de
xiǎng zhe`, `yìng hè zhe`, `tiáo sù qín`, `huáng fà chuí tiáo`, `biàn yāo huán
jiā`, `shuài qī zǐ yì rén`, `yī zhuó`, `jiàn gé`, `hé lòu zhī yǒu`,
`jī quǎn xiāng wén`, `yí rán zì lè`, `wú wèn jīn zhě`. Measured analyze time:
**7.5 ms** for 1,250 Hanzi (limit 2,000 ms; typical 5–10 ms).

### 6.2 Reconciliation with the authoritative spec and vectors

- `tests/xiaohe-vectors.json` (477 syllables, 12 zeroInitials, 133 tricky, 289
  final examples) validated by both the test suite and
  `tools/pinyin-build/validate-vectors.mjs`: **0 mismatches** across `code`,
  `initial`, `final`, `initialKey`, `finalKey`, `zeroInitial`, `writtenFinal`,
  `pinyinAscii`, and every `codeAliases` entry (aliases canonicalize to the same
  code). All invariants hold: `code === initialKey + finalKey`; for non-zero
  `finalKey === FINAL_KEYS[final]`; zero-initial `finalKey` is the literal pressed
  second key, per the agreed Option A convention (vectors were updated to carry
  pressed keys; no nulls).
- Two informational char-default differences: 曾 (`zēng` vector vs pinyin-pro
  default `céng`) and 还 (`huán` vector vs default `hái`). Vectors state pinyin
  explicitly; the engine's char defaults are documented in §2.2.
- `docs/xiaohe-spec.md` §§0/9/10/12 agree with the engine:
  - §0: canonical `yu/ju/qu/xu`, aliases only; official zero initials
    `ai/ei/ao/ou/an/en`; engine follows this.
  - §9.3 interjections: official special codes `om/on/og`; Rime/xhup differ. The
    engine does **not** emit `om/on/og`; it maps 嗯 `en` (official `enk`/`enkx`,
    Rime `en`), 呣 `mu` (Rime `mu`; official `om`/`mz`), and returns null for
    bare `m/n/ng/hm/hng` syllables; `呣/唔` and n/ng/m readings are not core
    vectors. This is the documented optional-interjection policy; core vectors
    include 嗯 `en`, 哼 `heng`, 哟/唷 `yo`, 咯 `lo`, 鞥 `eng`, 诶 `ei` — all pass.
  - §9.4 `ê`/欸: 欸 is not in core vectors; engine leaves pinyin-pro's `ǎi`
    default (`欸乃 → ǎi nǎi`). `诶 → ei`; bare `ê` falls back to `ee`.
  - §9.7 polyphony: vectors specify pinyin; engine resolves 乐/约/长/还/谁/嗯 by
    context. `谁` defaults to pinyin-pro's `shuí` (`uv`); `shéi` (`uw`) is the
    alternative standard reading and is accepted by `syllableToCode('shei')`
    (the app/content uses `shuí`, matching content validation).
  - §12 open points: `所长` is left to pinyin-pro for the ambiguous "strong
    point" sense (`各有所长 → cháng`), while organisation titles
    (`研究所所长`, `派出所所长`, `副所长`) and `一家之长` map to `zhǎng`;
    `都会` alone stays pinyin-pro's `dōu huì` (`大都会 → dū`); rare
    Ext-A/B Hanzi without readings are `unreadable`.

### 6.3 Rime flypy algebra cross-check

`node tools/pinyin-build/validate-rime.mjs`:

```text
Downloading Rime luna_pinyin.dict.yaml (validation only)...
Rime luna_pinyin single-syllable spellings: 424
Comparable vectors written: 422 -> tools\pinyin-build\rime-flypy-vectors.json
Excluded (not 2-key Xiaohe syllables): 2 => eh (luna interjection spelling (誒/ㄝ)), lvan (luna spelling of 挛/孪 (luán); official code lr, Rime algebra gives lvj)
Mismatches: 0
```

The script applies the Rime `double_pinyin_flypy` `xform` algebra **without** its
compatibility `derive` rules (so official `ju/qu/xu/yu` and `ai/ei/ao/ou/an/en`
are primary, matching 10.9c). 422/422 comparable syllables agree on
`code/initial/final/keys`; the two exclusions are Rime luna spelling quirks
(`eh` for 誒/ㄝ; `lvan` for 挛/孪, where the engine normalizes to official `lr`).
The 422-vector table is kept as `tools/pinyin-build/rime-flypy-vectors.json` and
is asserted by the test suite (offline; the Rime dictionary itself is not needed
to run tests).

### 6.4 Authoritative vector run (`validate-vectors.mjs`)

```text
Vectors source: tests\xiaohe-vectors.json
Final examples checked: 289
Syllables: 477 | zeroInitials: 12 | tricky: 133 | vector entries validated: 624
Char default-reading check (syllables): 475/477 matched (informational; polyphonic characters may default to another reading)
Char default mismatches: 曾:zeng→céng/cg 还:huan→hái/hd
PROBLEMS: 0
```

### 6.5 Integration with curated content

`node tools/pinyin-build/check-content-engine.mjs` runs the built engine over
`assets/js/content.js` (content-curator's deliverable):

```text
singleChars: 400, bad: 0 []
finalExamples: 34, bad: 0 []
initialExamples: 23, bad: 0 []
zeroInitialExamples: 12, bad: 0 []
TOTAL sample units=636 hanzi=636 skipped=93 problems=0
```

All 636 Hanzi across the four articles (两键之间的节奏 204, 晨雾里的白鹤 202,
社戏（节选）121, 醉翁亭记（节选）109) are practiceable units (no unreadable or
unencodable Hanzi); every `finalExamples`/`initialExamples`/`zeroInitialExamples`
character resolves to the expected syllable/code; all 400 `singleChars` have
readable 2-key codes. Structural 助词 readings match content-notes: `地` → `de`
(e.g. `一个一个地`, `远远地`, `沙沙地`), `得` → `de`/`děi` as appropriate,
`谁` → `shuí`, `乐` → `lè`, `散` → `sàn`, `为` → `wéi`/`wèi`, `夹` → `jiā`.

### 6.6 Real browser `file://` check (headless Edge, offline)

`node tools/pinyin-build/browser-file-check.cjs` loads a local HTML file via
`file://` with Playwright/Edge, `context.setOffline(true)`, and asserts the
result:

```text
URL: file:///<repo>/tools/pinyin-build/browser-file-check.html
Edge: C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe
offline mode: true
requests: 2 | non-file requests: 0
console/page errors: 0
{
  "hasEngine": true,
  "version": "1.0.0",
  "codes": "xn he ul pb rh mw ge yb jp vi xu ll jm",
  "pinyin": "xiǎo hè shuāng pīn ràng měi gè yīn jié zhǐ xū liǎng jiàn",
  "hanzi": 13,
  "practice": 13,
  "skipped": 2,
  "yu": "yu",
  "ju": "ju",
  "nv": "nv"
}
BROWSER FILE:// CHECK PASSED
```

Only two `file:` requests occurred (the HTML and the engine script); networking
was disabled. The app's own browser e2e suite (root-owned) also runs against
this bundle.

---

## 7. Known limitations and heuristics

1. **Polyphone corrections are curated, not exhaustive.** pinyin-pro plus the
   rules cover all listed tricky pairs, the tested corrections and the curated
   articles, but Chinese has many polyphones. Known conservative gaps:
   - `所长` alone stays `suǒ cháng` (the "strong point" reading; organization
     titles like `研究所所长`/`副所长` are fixed); `都会` alone stays `dōu huì`
     (`大都会 → dū`); `学校长期`/`学校长江` are fixed but similar `X校/院 + 长期`
     idioms may still follow pinyin-pro; `长得很` at end is read `cháng` (very
     long), while `长得很高` is `zhǎng` (grows tall).
   - `得` complement display tone: safe patterns (`得很/得太/得快/…`) show `de`;
     other complement phrases (e.g. `冻得通红`, `老师说得对`) may display `dé`
     while the **code is still `de`** (dé and de share code `de`). `děi` vs
     `de` does change the code and is handled by the prioritized rules; a few
     noun subjects (e.g. `衣服得洗`) may still miss `děi`.
   - `地` particle detection is reduplication + curated adverbs/idioms. Unlisted
     two-character adverbs may remain `dì` (wrong code `di`), and a noun
     collision such as `安全地带上安全带` stays `dì` (while `安全地带` =
     safety zone is protected). Extend `DE_ADVERBS` in `src/corrections.js` if
     new content needs it.
   - `只` adverb/measure-word disambiguation is a heuristic (display tone only;
     code `vi` either way). Measure words after numerals/demonstratives are
     guarded; unusual inverse constructions may show the other tone.
   - Other well-known polyphones are left to pinyin-pro (e.g. `落枕/丢三落四`
     work, `落不是` not overridden; `一宿` fixed; `道行` works; `单县`, `乐清`,
     `尉迟`, `万俟`, `涡阳`, `繁峙` etc. proper-name/surname readings follow
     pinyin-pro defaults; `血` uses `xuè`, `熟` `shú`, `色` defaults to `sè`
     with `掉色/色子/褪色/落色 → shǎi`).
   - `谁` defaults to `shuí`; `约` to `yuē`; `欸` to `ǎi`; `嗯` to `en`;
     `呣` to `mu`; `咯` sentence-final to `lo` (standalone `咯` → `lo`; `咯咯/
     咯噔` → `gē`; `咯血` → `kǎ`); `呗` particle → `bei`, Buddhist `梵呗` etc.
     stay `bài`.
2. **Tone display** comes from pinyin-pro: `一`/`不` tone sandhi and neutral
   tones (`了/着/的/得/吗/们`) are applied, so display tones may differ from
   citation tones; Xiaohe codes are tone-insensitive and unaffected. `pinyin()`
   `toneType: 'num'` uses `0` for neutral tone.
3. **Erhua is not merged.** `儿` is always its own zero-initial `er` unit
   (`花儿 → hx er`, `一会儿 → yi hv er`). This matches pinyin-pro's output and
   keeps one unit per Hanzi. `儿` as a full syllable (`女儿`, `儿子`) is handled
   normally.
4. **Syllabic nasals / interjections.** `m/n/ng/hm/hng/eh` syllables return
   `null` from `syllableToCode`; the official 10.9c special codes `om/on/og`
   and xhup's `ng` are **not** implemented (mapping-researcher's §9.3 and §12
   allow this). Character overrides: `嗯 → en`, `呣 → mu`; `哼 → heng`,
   `唔 → wu`, `噷` uses pinyin-pro's default (`xīn`/`hěn`). If the app later
   needs `om/on/og`, add explicit overrides; core vectors do not require them.
5. **Unreadable Hanzi.** pinyin-pro does not cover every CJK Ext A/B–I
   character; unrecognized Hanzi (e.g. `㐀`, `𠀀`, `䀹`) are counted in
   `hanziCount` and placed in `skipped` with `reason: 'unreadable'` rather than
   being silently dropped. `䀹` in 鲁迅《秋夜》 is an example; if an article
   contains it, `practiceCount` will be one less than `hanziCount`.
6. **`skipped` includes every non-Hanzi code point** (spaces, newlines,
   punctuation, Latin, digits, emoji, combining marks, BOM/ZWSP/ZWJ, lone
   surrogates). This is intentional: every code point is accounted for and
   `charIndex` stays exact. The app should filter/count only `units` for
   practice.
7. **Correction rules are first-match-wins and ordered.** When adding rules,
   put specific patterns before general ones; a rule only sets a character index
   if no earlier rule already set it. Rules target display pinyin only; the code
   is derived from the resulting reading by the same parser.
8. **Tone-only vs code-changing differences**: `得 dé/de` and `只 zhī/zhǐ`,
   `干 gān/gàn`, `散 sǎn/sàn`, `数 shù/shǔ`, `为 wéi/wèi`, `分 fēn/fèn`, etc.
   share codes; display tones may vary. `得 děi` (`dw`), `地 de` (`de` vs
   `di`), `长 zhǎng` (`vh` vs `ih`), `还 huán` (`hr` vs `hd`), `乐 yuè` (`yt` vs
   `le`), `朝 zhāo` (`vc` vs `ic`), `重 chóng` (`is` vs `vs`), `传 zhuàn` (`vr`
   vs `ir`), `和 huó/hè/hú` (`ho`/`he`/`hu` vs `he`), `行 háng` (`hh` vs `xk`),
   `泊 pō` (`po` vs `bo`), `屏 bǐng` (`bk` vs `pk`), `宿 xiǔ` (`xq` vs `su`),
   `圈 juàn` (`jr` vs `qr`), `率 shuài` (`uk` vs `lv`), `系 jì` (`ji` vs `xi`),
   `薄 bó` (`bo` vs `bc`) are the code-changing ones that the corrections target.
9. **Bundle size / data**: 483,565 bytes (470.9 KiB) uncompressed; under the
   1.5 MB target. All dictionary data is inside; there is no lazy loading.
   Tree-shaking keeps pinyin-pro's `pinyin` API path; unrelated APIs (`match`,
   `html`, `segment`, custom dicts) are dropped.
10. **ASCII-only output** avoids `file://` charset pitfalls; non-ASCII regex
    literals and strings are emitted as `\uXXXX` escapes. The file has no BOM.
11. **Not exposed**: `writtenFinal`, `phonologicalFinal`, `codeAliases`,
    `keyLayout` from the spec/vectors are not fields of the engine API (the
    task-specified API is fixed). The app can derive key labels from
    `initialKey`/`finalKey`/`code`; `final` is the canonical table name.
12. **`y`/`w` and `j/q/x/y+ü` are orthographic**: `final` is `"u"` for
    `ju/qu/xu/yu` (official key U). Users wanting the phonological final (`ü`)
    should map it in the UI; the spec's `phonologicalFinal` field documents this.

---

## 8. Build and reproduce

```powershell
$node = 'node'
$pnpm = 'pnpm'
Set-Location 'tools/pinyin-build'

& $node $pnpm install        # pinyin-pro@3.29.5, esbuild@0.28.2 (pinned); lockfile committed
& $node build.mjs            # -> ../../assets/js/pinyin-engine.js
& $node ../../tests/pinyin-engine.test.mjs
& $node validate-rime.mjs    # downloads Rime luna snapshot if missing; writes rime-flypy-vectors.json
& $node validate-vectors.mjs # validates tests/xiaohe-vectors.json
& $node check-content-engine.mjs
& $node browser-file-check.cjs
```

`build.mjs` details:

- esbuild `bundle`, `format: 'iife'`, `platform: 'browser'`, `target: ['es2018']`,
  `minify: true`, `treeShaking: true`, `legalComments: 'none'`; `__XH_VERSION__`
  is injected from `package.json` (`1.0.0`). Output has no imports/exports and no
  `window` dependencies beyond attaching `window.XHPinyin`.
- **ASCII escaping**: esbuild's `charset: 'ascii'` escapes string literals but
  leaves non-ASCII in regex literals (pinyin-pro tone-mark regexes and the
  Chinese correction patterns). `build.mjs` post-processes every non-ASCII code
  unit to `\uXXXX`, which is valid in both regex and string literals. The result
  is pure ASCII, no BOM.
- **Post-build checks** (fail the build): size < 1.5 MB; ASCII-only; no BOM;
  no `fetch(`, `XMLHttpRequest`, `WebSocket`, `sendBeacon`, dynamic `import(`,
  `require(`, `importScripts`, `document.`, `localStorage`, `TextEncoder`;
  `window` + `XHPinyin` present; no `http(s)://` in the code body.
- Build is deterministic: re-running `node build.mjs` on the same sources/deps
  reproduces SHA-256 `c14fba8b…` and size 483,565 bytes.
- `pnpm-workspace.yaml` sets `allowBuilds: { esbuild: false }` (pnpm 11 setting;
  esbuild's platform binary comes from its optional dependency and works without
  its postinstall, which would require `node` on PATH). `install` exits 0.

### 8.1 File map

| Path | Role |
|---|---|
| `assets/js/pinyin-engine.js` | **Deliverable bundle** (generated; do not hand-edit) |
| `tools/pinyin-build/src/mapping.js` | Tables, tone stripping, normalization, syllable parser, Hanzi detection |
| `tools/pinyin-build/src/corrections.js` | Curated polyphone rules (first-match-wins) |
| `tools/pinyin-build/src/engine.js` | Alignment, reading pipeline, API, global export |
| `tools/pinyin-build/build.mjs` | esbuild config, ASCII escape, checks, banner |
| `tools/pinyin-build/validate-rime.mjs` | Rime algebra cross-check → `rime-flypy-vectors.json` |
| `tools/pinyin-build/validate-vectors.mjs` | Authoritative vector validation |
| `tools/pinyin-build/check-content-engine.mjs` | Engine × content integration check |
| `tools/pinyin-build/browser-file-check.{cjs,html}` | Real Edge `file://` offline check |
| `tools/pinyin-build/sample-analyze.mjs` | Prints the sample output in §9 |
| `tools/pinyin-build/README.md` | Workspace command cheat-sheet |
| `tests/pinyin-engine.test.mjs` | 30-test suite (bare-VM sandbox) |
| `docs/pinyin-engine.md` | This document |
| `docs/xiaohe-spec.md`, `tests/xiaohe-vectors.json` | Mapping spec + vectors (mapping-researcher; validated by this engine) |
| `tools/mapping-check/…` | Mapping evidence/validation scripts (mapping-researcher) |
| `assets/js/content.js`, `assets/js/app.js`, … | App/content (other owners; not modified) |

---

## 9. Sample `analyze()` output (actual)

### 9.1 `小鹤双拼，让每个音节只需两键。`

```json
{
  "text": "小鹤双拼，让每个音节只需两键。",
  "units": [
    {"char":"小","charIndex":0,"pinyin":"xiǎo","pinyinPlain":"xiao","initial":"x","final":"iao","initialKey":"x","finalKey":"n","code":"xn","zeroInitial":false},
    {"char":"鹤","charIndex":1,"pinyin":"hè","pinyinPlain":"he","initial":"h","final":"e","initialKey":"h","finalKey":"e","code":"he","zeroInitial":false},
    {"char":"双","charIndex":2,"pinyin":"shuāng","pinyinPlain":"shuang","initial":"sh","final":"uang","initialKey":"u","finalKey":"l","code":"ul","zeroInitial":false},
    {"char":"拼","charIndex":3,"pinyin":"pīn","pinyinPlain":"pin","initial":"p","final":"in","initialKey":"p","finalKey":"b","code":"pb","zeroInitial":false},
    {"char":"让","charIndex":5,"pinyin":"ràng","pinyinPlain":"rang","initial":"r","final":"ang","initialKey":"r","finalKey":"h","code":"rh","zeroInitial":false},
    {"char":"每","charIndex":6,"pinyin":"měi","pinyinPlain":"mei","initial":"m","final":"ei","initialKey":"m","finalKey":"w","code":"mw","zeroInitial":false},
    {"char":"个","charIndex":7,"pinyin":"gè","pinyinPlain":"ge","initial":"g","final":"e","initialKey":"g","finalKey":"e","code":"ge","zeroInitial":false},
    {"char":"音","charIndex":8,"pinyin":"yīn","pinyinPlain":"yin","initial":"y","final":"in","initialKey":"y","finalKey":"b","code":"yb","zeroInitial":false},
    {"char":"节","charIndex":9,"pinyin":"jié","pinyinPlain":"jie","initial":"j","final":"ie","initialKey":"j","finalKey":"p","code":"jp","zeroInitial":false},
    {"char":"只","charIndex":10,"pinyin":"zhǐ","pinyinPlain":"zhi","initial":"zh","final":"i","initialKey":"v","finalKey":"i","code":"vi","zeroInitial":false},
    {"char":"需","charIndex":11,"pinyin":"xū","pinyinPlain":"xu","initial":"x","final":"u","initialKey":"x","finalKey":"u","code":"xu","zeroInitial":false},
    {"char":"两","charIndex":12,"pinyin":"liǎng","pinyinPlain":"liang","initial":"l","final":"iang","initialKey":"l","finalKey":"l","code":"ll","zeroInitial":false},
    {"char":"键","charIndex":13,"pinyin":"jiàn","pinyinPlain":"jian","initial":"j","final":"ian","initialKey":"j","finalKey":"m","code":"jm","zeroInitial":false}
  ],
  "skipped": [
    {"char":"，","charIndex":4,"reason":"non-hanzi"},
    {"char":"。","charIndex":14,"reason":"non-hanzi"}
  ],
  "hanziCount": 13,
  "practiceCount": 13
}
```

(`只` is corrected to `zhǐ`; `需` shows the official `xu`/U-key rule; `双` shows
`sh→u` + `uang→l`.)

### 9.2 `音乐让我快乐，觉得睡觉很重要。`

| char | charIndex | pinyin | pinyinPlain | initial | final | initialKey | finalKey | code | zeroInitial |
|---|---:|---|---|---|---|---|---|---|---|
| 音 | 0 | yīn | yin | y | in | y | b | yb | false |
| 乐 | 1 | yuè | yue | y | üe | y | t | yt | false |
| 让 | 2 | ràng | rang | r | ang | r | h | rh | false |
| 我 | 3 | wǒ | wo | w | o | w | o | wo | false |
| 快 | 4 | kuài | kuai | k | uai | k | k | kk | false |
| 乐 | 5 | lè | le | l | e | l | e | le | false |
| 觉 | 7 | jué | jue | j | üe | j | t | jt | false |
| 得 | 8 | de | de | d | e | d | e | de | false |
| 睡 | 9 | shuì | shui | sh | ui | u | v | uv | false |
| 觉 | 10 | jiào | jiao | j | iao | j | n | jn | false |
| 很 | 11 | hěn | hen | h | en | h | f | hf | false |
| 重 | 12 | zhòng | zhong | zh | ong | v | s | vs | false |
| 要 | 13 | yào | yao | y | ao | y | c | yc | false |

`hanziCount=13, practiceCount=13, skipped=[{"char":"，","charIndex":6,"reason":"non-hanzi"},{"char":"。","charIndex":14,"reason":"non-hanzi"}]`

### 9.3 `他长得很高，慢慢地走过来，还得再练一练。`

| char | charIndex | pinyin | pinyinPlain | initial | final | initialKey | finalKey | code | zeroInitial |
|---|---:|---|---|---|---|---|---|---|---|
| 他 | 0 | tā | ta | t | a | t | a | ta | false |
| 长 | 1 | zhǎng | zhang | zh | ang | v | h | vh | false |
| 得 | 2 | de | de | d | e | d | e | de | false |
| 很 | 3 | hěn | hen | h | en | h | f | hf | false |
| 高 | 4 | gāo | gao | g | ao | g | c | gc | false |
| 慢 | 6 | màn | man | m | an | m | j | mj | false |
| 慢 | 7 | màn | man | m | an | m | j | mj | false |
| 地 | 8 | de | de | d | e | d | e | de | false |
| 走 | 9 | zǒu | zou | z | ou | z | z | zz | false |
| 过 | 10 | guò | guo | g | uo | g | o | go | false |
| 来 | 11 | lái | lai | l | ai | l | d | ld | false |
| 还 | 13 | hái | hai | h | ai | h | d | hd | false |
| 得 | 14 | děi | dei | d | ei | d | w | dw | false |
| 再 | 15 | zài | zai | z | ai | z | d | zd | false |
| 练 | 16 | liàn | lian | l | ian | l | m | lm | false |
| 一 | 17 | yi | yi | y | i | y | i | yi | false |
| 练 | 18 | liàn | lian | l | ian | l | m | lm | false |

`hanziCount=17, practiceCount=17, skipped=[{"char":"，","charIndex":5,"reason":"non-hanzi"},{"char":"，","charIndex":12,"reason":"non-hanzi"},{"char":"。","charIndex":19,"reason":"non-hanzi"}]`

This shows `长` → `zhǎng` (`vh`), `得` complement → `de` (`de`), `地` particle →
`de` (`de`), `还` → `hái` (`hd`), `得` "must" → `děi` (`dw`), and `一` neutral
`yi` (`yi`).

---

## 10. Change log

- **1.0.0 (2026-12-30)** — initial delivery. Built around pinyin-pro 3.29.5;
  official canonical `yu/ju/qu/xu` policy (brief's `yv/jv/qv/xv` resolved to
  official per lead + mapping-researcher); zero-initial pressed-key convention
  (Option A); curated polyphone layer; 30 tests; Rime 422/422; authoritative
  vectors 624/624 entries; content integration 636/636 sample Hanzi; real
  `file://` Edge offline check.
