# mapping-check — 小鹤双拼 mapping research & verification

Everything here supports the two task-1 deliverables:

- [`../../docs/xiaohe-spec.md`](../../docs/xiaohe-spec.md) — authoritative spec with citations and contradiction analysis.
- [`../../tests/xiaohe-vectors.json`](../../tests/xiaohe-vectors.json) — machine-readable vectors (built by `build_vectors.py`).

Nothing in this directory is part of the app runtime; it is verification/research tooling.

## Quick start (from the repository root)

```powershell
$py = 'python'
& $py tools/mapping-check/check_candidates.py    # validate curated (pinyin, char) pairs
& $py tools/mapping-check/verify_mapping.py      # compare all sources; writes research/report-verify.txt
& $py tools/mapping-check/build_vectors.py       # rebuild tests/xiaohe-vectors.json + assertions
```

The scripts resolve most paths relative to their own location for the data, but `candidates.py` / `build_vectors.py` read `../../tests/`; run from the project root (or adjust `OUT_PATH`). For a fresh clone, install `pypinyin` (`pip install pypinyin`) and place the research snapshots you want to compare against under `research/` (official flypy dictionaries, Rime data, `flypy_help.chm`, etc.). Those third-party snapshots and the local `.pylib/` environment are **not committed** to the repository; the app runtime and the shipped vector tests do not need them. `verify_mapping.py` / `check_candidates.py` will report missing source files if the snapshots are absent.

## Files

| File | Purpose |
|---|---|
| `xiaohe_map.py` | Reference implementation of the mapping: initials, finals, zero initials, written-final lookup, decomposition, Rime flypy algebra replica. |
| `candidates.py` | Curated 477 `(pinyin, char)` pairs used as the vector source. |
| `check_candidates.py` | Quick validation of candidates against pypinyin/luna + official 10.9c + xhup. |
| `verify_mapping.py` | Full source comparison (official 10.9c, xhup core+ext, Rime algebra, pypinyin, luna); produces the mismatch lists and alias analysis. |
| `build_vectors.py` | Validates every candidate, builds `finals`/`keyLayout`/`syllables`/`zeroInitials`/`tricky`/`edgeCases`/`compatibility`/`verification`/`sources`, writes `tests/xiaohe-vectors.json`, and asserts the invariants. |
| `coverage.py`, `rare_codes.py`, `xhup_ext_scan.py`, `inspect_vectors*.py`, `anomaly*.py`, `analyze*.py`, `interjections.py`, `syllables.py` | Small one-off research helpers kept for auditability. |
| `.pylib/` | Vendored `pypinyin` 0.56 (for reproduction only). |
| `research/` | Raw snapshots + extraction artifacts + reports (see below). |

## research/ (raw snapshots, accessed 2026-12-30)

- `luna_pinyin.dict.yaml` — Rime luna_pinyin (2024.02.10).
- `official-10.9c-primary.dict.yaml`, `official-10.9c-full-char.dict.yaml` — 小鹤音形 10.9c official code table (extracted), from <https://github.com/jqtmviyu/flypy>.
- `flypy_help.chm` + `flypy_help/` — official help CHM extracted to HTML (`1.shuangpin.html`, `5_3lingshengmu.html`, `2_4lz.html`, `help.html`, ...).
- `xhup-lookup-flypy_chars.dict.yaml`, `xhup-lookup-flypy_chars_ext.dict.yaml`, `xhup-lookup-flyhe_chars.dict.yaml` — xhup-lookup / rime-fast-xhup 2026-01 data (<https://github.com/cyriusweng/xhup-lookup>).
- `flypy-keymap-official-1.webp`, `flypy-keymap-official-2.png` — official key map images from the 看云 docs.
- `report-verify.txt`, `report-official.txt`, `report-edge.txt` — generated analysis reports (not hand-edited).

## Key findings (short version)

- Canonical 小鹤 follows 小鹤音形 10.9c / 看云 / xhup: **鱼=yu, 雨=yu, 与=yu, 玉=yu, 语=yu; ju/qu/xu/yu**; `yv/jv/qv/xv` are Rime/Sogou/WeChat compatibility aliases only (0 such prefixes in 13,414 official and 52,054 xhup entries).
- `ü` after n/l → `v` (`nv`, `lv`, `nt`, `lt`); after j/q/x/y → written `u` (`ju`, `qu`, `xu`, `yu`; `jue=jt`, `juan=jr`, `jun=jy`).
- y/w are initials + orthographic remainder: 要=yc, 有=yz, 眼=yj, 样=yh, 用=ys, 也=ye, 月=yt, 元=yr, 云=yy, 英=yk, 外=wd, 万=wj, 王=wh, 文=wf, 翁=wg, 为=ww, 我=wo, 五=wu, 一=yi; 鸭=ya, 挖=wa, 哟=yo; 咯=lo.
- Zero-initial: a=aa, o=oo, e=ee; ai/ei/ao/ou/an/en/er unchanged; ang=ah, eng=eg. Rime derives `ad/ew/ac/oz/aj/ef` aliases only; official is `ai/an/...` (爱=ai, 安=an, 昂=ah).
- Interjections: official 10.9c special codes `om/on/og` for m/n/ng; Rime passes m/n/ng literally; xhup uses `ng` for 嗯/唔; 哼 hng→hg; 噷 hm unsupported. Kept in `edgeCases`, not core vectors.

See the spec for the full evidence and field semantics.
