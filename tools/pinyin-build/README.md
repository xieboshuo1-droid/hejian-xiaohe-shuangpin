# pinyin-build — Xiaohe Shuangpin browser engine build workspace

Builds `assets/js/pinyin-engine.js`: a self-contained classic-script IIFE
(`window.XHPinyin`) that converts Chinese text to 小鹤双拼 codes using
pinyin-pro's whole-text polyphone resolution plus a curated correction layer.

Full API, mapping rules, provenance and test output: [`docs/pinyin-engine.md`](../../docs/pinyin-engine.md).

## Commands

Use the bundled Node (v24.21.0) and pnpm:

```powershell
$node = 'node'
$pnpm = 'pnpm'

# from tools/pinyin-build
& $node $pnpm install                 # installs pinyin-pro@3.29.5 + esbuild@0.28.2 (pinned)
& $node build.mjs                     # build + post-build checks -> ../../assets/js/pinyin-engine.js
& $node ../../tests/pinyin-engine.test.mjs       # 30 tests, bare-VM sandbox
& $node validate-rime.mjs             # Rime flypy algebra cross-check (downloads luna dict if missing)
& $node validate-vectors.mjs          # validates tests/xiaohe-vectors.json (477+12+133 vectors)
& $node check-content-engine.mjs      # engine × assets/js/content.js integration check
& $node sample-analyze.mjs            # prints analyze() examples used in docs
& $node browser-file-check.cjs        # real Edge file:// offline check (uses tests/e2e playwright-core)
```

## Files

| Path | Purpose |
|---|---|
| `src/mapping.js` | Initial/final/zero-initial tables, tone stripping, syllable normalization + parser |
| `src/corrections.js` | Curated whole-text polyphone corrections layered over pinyin-pro |
| `src/engine.js` | pinyin-pro alignment, `analyze` / `charToCode` / `syllableToCode` / `pinyin`, global export |
| `build.mjs` | esbuild IIFE bundle, ASCII escaping, size/API/license post-build checks |
| `validate-rime.mjs` | Applies Rime `double_pinyin_flypy` xform algebra to 424 luna_pinyin syllables → `rime-flypy-vectors.json` |
| `validate-vectors.mjs` | Runs the authoritative mapping-researcher vectors through the built engine |
| `check-content-engine.mjs` | Runs the built engine over all curated articles/examples/singleChars |
| `browser-file-check.cjs` / `.html` | Loads the bundle from `file://` in headless Edge with networking disabled |
| `sample-analyze.mjs` | Generates the sample output embedded in docs |
| `research/` | Created on demand by `validate-rime.mjs` (Rime luna snapshot; validation only, not redistributed) |

Third-party code: pinyin-pro 3.29.5 (MIT), bundled; esbuild 0.28.2 (MIT), build-time only.
