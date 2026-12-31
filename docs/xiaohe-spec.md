# 小鹤双拼（Xiaohe Shuangpin）音码规范与测试向量

> **Status:** locked, 2026-12-30. Covers only the **音码** (双拼) part of 小鹤音形; 鹤形/形码 is out of scope.
> **Machine-readable vectors:** [`tests/xiaohe-vectors.json`](../tests/xiaohe-vectors.json) — 477 syllable vectors, 35 finals, 12 zero initials, 133 tricky cases, 8 edge-case groups.
> **Reproduce:** `python tools/mapping-check/build_vectors.py` and `python tools/mapping-check/verify_mapping.py` (bundled Python + pypinyin in `tools/mapping-check/.pylib`; raw source snapshots in `tools/mapping-check/research/`).

## 0. TL;DR — what is confirmed and what changed from the task brief

| Item | Task brief | Resolution here | Evidence |
|---|---|---|---|
| Finals layout | q=iu, w=ei, r=uan/üan, t=ue/üe, y=un/ün, o=o/uo, k=ing/uai, l=iang/uang, x=ia/ua, s=ong/iong, v=ui/ü, … | **Confirmed** (34 keyed finals + `er` special) | official key map; 看云 1.1; Rime algebra; xhup |
| Initials | 23; zh=v, ch=i, sh=u; y/w are initials | **Confirmed** | official key map; Rime; 整体认读 table |
| Zero initial | a=aa, o=oo, e=ee; ai/ei/ao/ou/an/en/er stay; ang=ah, eng=eg; 爱=ai, 安=an, 昂=ah | **Confirmed** | 看云 1.1; official help 零声母; 10.9c has no ad/aj/… codes |
| y/w rule | y/w initial + orthographic remainder; 要=yc, 有=yz, 外=wd, 万=wj, 王=wh, 文=wf, 翁=wg, 也=ye, 用=ys, … | **Confirmed** | 10.9c prefixes; Rime; 整体认读 table; xhup |
| **鱼/雨** | **鱼/雨 = yu → yv** | **Corrected: 鱼=yu, 雨=yu, 与=yu, 玉=yu, 语=yu**; `yv` is a compatibility alias only | 10.9c: 鱼=yuda, 与=yuaa, 雨=yuad; **0** `yv` prefixes in 13,414 official / 52,054 xhup entries; Rime dictionary is `yu` and only *derives* `yv`; 整体认读 `yu→yu` |
| **ju/qu/xu/yu** | **ju=jv, qu=qv, xu=xv, yu=yv** | **Corrected: ju, qu, xu, yu**; `jv/qv/xv/yv` are compatibility aliases only | 10.9c: 句=jubk, 去=quts, 需=xuye; **0** such prefixes; 汉语拼音方案 & Bilibili: ü after j/q/x/y is written u; Rime dictionary is ju/qu/xu/yu |
| ü after n/l | nü=nv, lü=lv; nüe/lüe→t | **Confirmed**: nü=nv, lü=lv, nüe=nt, lüe=lt | 10.9c/xhup: 女=nv, 绿=lv, 略=lt, 虐=nt |
| r=uan/üan, y=un/ün | as stated | **Confirmed phonologically**; note `üan` is always written `uan`, `ün` always written `un`; official keycaps print **r=uan**, **y=un**; `t=ue/üe` has two written forms | official key map; 10.9c prefixes; Rime `uan→r`, `un→y`, `[uv]e→t` |
| er | special, not one of 34 keyed finals | **Confirmed**: `er` is zero-initial-only, no key; 儿/而/耳/二/尔/洱 → `er` | 看云; help 零声母; 10.9c (`而 er`, `儿 erp`, `耳 era`, `二 eraa`); Rime `er→er` |
| yo / lo | edge | **Confirmed**: 哟/唷 = `yo`; 咯 = `lo` (same code as `luo`) | 10.9c: 哟 yoku, 唷 yoko, 咯 lok/lokk; xhup: yo~ku, yo~ko, lo~kk |
| m/n/ng interjections | if relevant | **Edge only**: official 10.9c special codes **om/on/og**; xhup uses `ng` for 嗯/唔; Rime passes `m/n/ng` literally; 哼 hng folds to heng→`hg`; 噷 `hm` unsupported | 10.9c, xhup, luna, Rime algebra; see §9 |
| Rime zero-initial aliases | — | **Compatibility only**: Rime derives `ad/ew/ac/oz/aj/ef`; official is `ai/ei/ao/ou/an/en` | Rime algebra; official 10.9c/xhup have zero such prefixes |

**Bottom line for the engine:** emit official canonical codes (`yu`, `ju`, `qu`, `xu`; `ai`, `ei`, `ao`, `ou`, `an`, `en`; `ang→ah`, `eng→eg`). Optionally **accept** `yv/jv/qv/xv` and `ad/ew/ac/oz/aj/ef` as input aliases, canonicalizing to the official output. Vectors mark every alias in `codeAliases` and never use it as `code`.

---

## 1. Sources and evidence hierarchy

Primary/official sources (highest weight):

1. **小鹤官方「小鹤入门 · 1.1 双拼（音）」** (看云): <https://www.kancloud.cn/flypy/xhrm/3245086> — 双拼方案, 零声母 three-length rule, official key map, official mnemonics.
2. **小鹤音形 - 使用入门 · 双拼方案** (看云): <https://www.kancloud.cn/xhyx/xhyx/1917920> (mirror: <https://www.kancloud.cn/yphy/xhyx/2092632>) — same rule text + official key map image.
3. **官方帮助站点** <https://help.flypy.com/>; the official help CHM (`flypy_help.chm`) was extracted and read locally: `1.shuangpin.html` (双拼), `5_3lingshengmu.html` (谈谈双拼零声母方案), `2_4lz.html` (拆分例字 with full codes), `help.html` (入门).
   - `5_3lingshengmu.html` lists the zero-initial syllables as **a, an, ai, ao, ang, e, en, ei, er, eng, o, ou** and says 双字母音节保持全拼方式.
   - `2_4lz.html` independently gives full codes: 玉 **yuwd**, 屿 **yuey**, 律 **lviy**, 具 **juqb**, 却 **qtte**, 雪 **xtye**, 双拼 **ulpb**, 鹤 **hedn**.
4. **小鹤双拼官方键位图**:
   - <https://img.kancloud.cn/fa/9c/fa9ccdb9696407e358be3aa09ccc479e_1100x500.webp> (from 看云 1.1)
   - <https://img.kancloud.cn/8b/18/8b18a2c1a47537a6c5cba38d134b5815_1100x500.png> (from 看云 双拼方案)
   Both show the 26-key layout: `r=uan`, `t=ue/üe`, `y=un`, `o=o/uo`, `s=ong/iong`, `k=uai/ing`, `l=iang/uang`, `x=ia/ua`, `v=zh/ui/ü` (with mnemonic 追/鱼), `i=ch/i`, `u=sh/u`, etc.
5. **小鹤音形 10.9c 官方码表（提取）**: <https://github.com/jqtmviyu/flypy> — README states the tables are extracted from official **10.9c**. Files used: `flypy/flypy.primary.dict.yaml` (62,788 rows, 11,415 single-char rows) and `flypy/flypy.full.char.dict.yaml` (2,025 rows). Single-char rows with a ≥2-key code give **13,414** entries and **412** distinct 音码 prefixes.
6. **汉语拼音方案** (1958, NPC): <https://flk.npc.gov.cn/detail?title=%E4%B8%AD%E5%8D%8E%E4%BA%BA%E6%B0%91%E5%85%B1%E5%92%8C%E5%9B%BD%E7%AC%AC%E4%B8%80%E5%B1%8A%E5%85%A8%E5%9B%BD%E4%BA%BA%E6%B0%91%E4%BB%A3%E8%A1%A8%E5%A4%A7%E4%BC%9A%E7%AC%AC%E4%BA%94%E6%AC%A1%E4%BC%9A%E8%AE%AE%E5%85%B3%E4%BA%8E%E6%B1%89%E8%AF%AD%E6%8B%BC%E9%9F%B3%E6%96%B9%E6%A1%88%E7%9A%84%E5%86%B3%E8%AE%AE&id=328b1241fb274209ae12f9fc35cf0613> — ü after j/q/x is written `ju/qu/xu`; after n/l it stays `nü/lü`; zero-initial i/u/ü rows are written `yi/ya/ye/yao/you/yan/yin/yang/ying/yong`, `wu/wa/wo/wai/wei/wan/wen/wang/weng`, `yu/yue/yuan/yun`.

Independent implementations / cross-checks:

7. **Rime `double_pinyin_flypy.schema.yaml` v0.18**: <https://github.com/rime/rime-double-pinyin/blob/master/double_pinyin_flypy.schema.yaml> — the exact speller algebra used here (see §8).
8. **Rime `luna_pinyin.dict.yaml`** (2024.02.10): <https://github.com/rime/rime-luna-pinyin> — independent readings used in mechanical verification.
9. **xhup-lookup / 小鹤反查**: <https://github.com/cyriusweng/xhup-lookup>, data from **rime-fast-xhup** <https://github.com/boomker/rime-fast-xhup>. Files used: `flypy_chars.dict.yaml` (9,792 rows, 2026-01-21) and `flypy_chars_ext.dict.yaml` (42,262 rows) = **52,054** 音形 entries, 418 distinct 音码 prefixes. Target examples: 鱼 `yu~da`, 与 `yu~aa`, 雨 `yu~ad`, 玉 `yu~wd`, 语 `yu~yk`, 月 `yt~ka`, 元 `yr~ee`, 云 `yy~es`, 用 `ys~kl`, 有 `yz~uo`, 外 `wd~xb`, 万 `wj~ap`, 王 `wh~at`, 文 `wf~wx`, 翁 `wg~bx`, 要 `yc~xn`, 也 `ye~vv`, 女 `nv~va`, 绿 `lv~su`, 略 `lt~tk`, 决 `jt~dg`, 句 `ju~bk`, 去 `qu~ts`, 需 `xu~ye`, 学 `xt~xz`, 远 `yr~ze`, 运 `yy~zs`, 永 `ys~dn`, 又 `yz~vn`, 由 `yz~la`.
10. **小小输入法简介** (哔哩哔哩, 2026-04-17): <https://www.bilibili.com/opus/811746680062869529> — explicit 整体认读 table and “ü 与 j、q、x、y 在一起使用时应写作 ju、qu、xu、yu”.
11. **Seng-Jik/FlyPY-CodeTable** (2026-12): <https://github.com/Seng-Jik/FlyPY-CodeTable> — independent 音码 rule statement (ü after n/l written v, after j/q/x/y written u; zero-initial rules; `m/n/ng→om/on/og` official special codes; 418 codes / 419 syllables).
12. **飞鹤（小鹤双拼）输入法 README**: <https://github.com/icefairy/feihe> — independent implementation: same layout, zero-initial three-length table, `ü` examples (`lv`, `xue→xt`), y/w as initials.
13. **qingjian issue #422**: <https://github.com/qingjian-team/qingjian/issues/422> — “小鹤双拼时 j/q/x/y 后面的 ü 现在只能用 u 键打出：ju/qu/xu/yu 可以出字，但 jv/qv/xv/yv 认不出来… 搜狗、微信这些输入法的小鹤双拼都接受这种写法… Rime 的 double_pinyin_flypy 有 derive/^([jqxy])u$/$1v/”.
14. **zhiyi_ime issue #49**: <https://github.com/dd1000001000/zhiyi_ime/issues/49> — 小鹤/自然码/智能ABC tables generated `yu` only, `yv` missing; fixed to accept both; original writing unchanged.
15. Background only: 百度百科「小鹤双拼」, 维基百科「双拼」. (The official sources above are sufficient.)

All URLs accessed **2026-12-30**. Raw snapshots are kept in `tools/mapping-check/research/` (not part of the app; see `tools/mapping-check/README.md`).

---

## 2. Scheme model

A syllable is **two keys**: key 1 = initial (or zero-initial handling), key 2 = final (or zero-initial handling).

- **23 initials**: `b p m f d t n l g k h j q x zh ch sh r z c s y w`.
  - `zh→v`, `ch→i`, `sh→u`; all others use their own letter.
  - **y and w are treated as initials.** They also happen to be final keys (`y=un/ün`, `w=ei`), but as key 1 they are the initial and key 2 is the orthographic remainder.
- **34 keyed finals** on the 26 keys (see §3–§4) + **`er` special** (no key; zero-initial only).
- **12 zero-initial syllables**: `a, o, e, ai, ei, ao, ou, an, en, er, ang, eng`.
- **Canonical code invariant** for initial-bearing syllables: `code = initialKeys[initial] + finalKey`, where `final` is the canonical final-table name and `finalKey` comes from the layout. `writtenFinal` records the actual orthography (e.g. 月 `yue`: `writtenFinal=ue`, `final=üe`, `finalKey=t`; 鱼 `yu`: `writtenFinal=u`, `final=u`, `finalKey=u`; 女 `nü`: `writtenFinal=ü`, `final=ü`, `finalKey=v`).

---

## 3. Key layout (26 keys)

Official keycaps are repeated from the official key map image. "Finals" lists phonological coverage; keycaps sometimes omit the ü-variant because of orthography (`üan` is always written `uan`, `ün` always written `un`).

| Key | Initial role | Final role(s) | Official keycap | Multi-final? | Notes |
|---|---|---|---|---|---|
| q | q | iu | iu | no | 秋 qiu = qq |
| w | w | ei | ei | no | 为 wei = ww; w as initial uses orthographic remainder (§7) |
| e | — | e | e | no | 车 che = ie (ch+e), 也 ye = ye |
| r | r | uan, üan | uan | **yes** | üan is always written uan (juan/quan/xuan/yuan) |
| t | t | üe (written ue / üe / ve) | ue / üe | variant | one final, two written forms: jue/que/xue/yue vs nüe/lüe |
| y | y | un, ün | un | **yes** | ün is always written un (jun/qun/xun/yun); y as initial uses remainder |
| u | sh | u | u | no | 书 shu = uu; 出 chu = iu; 住 zhu = vu |
| i | ch | i | i | no | 知 zhi = vi; 吃 chi = ii; 是 shi = ui |
| o | — | o, uo | o / uo | **yes** | bo/po/mo/fo/wo use o; duo/guo/… use uo |
| p | p | ie | ie | no | 姐 jie = jp |
| a | — | a | a | no | 他 ta = ta; 鸭 ya = ya (not yx) |
| s | s | ong, iong | ong / iong | **yes** | yong (phono iong, written ong) = ys |
| d | d | ai | ai | no | 来 lai = ld; 外 wai = wd (not uai key k) |
| f | f | en | en | no | 文 wen = wf |
| g | g | eng | eng | no | 翁 weng = wg; 能 neng = ng |
| h | h | ang | ang | no | 王 wang = wh; 脏 zang = zh |
| j | j | an | an | no | 看 kan = kj; 眼 yan = yj |
| k | k | ing, uai | uai / ing | **yes** | 英 ying = yk; 快 kuai = kk |
| l | l | iang, uang | iang / uang | **yes** | 两 liang = ll; 王 wang = wh (not l) |
| z | z | ou | ou | no | 走 zou = zz; 有 you = yz |
| x | x | ia, ua | ia / ua | **yes** | 家 jia = jx; 花 hua = hx; 鸭 ya = ya (not yx) |
| c | c | ao | ao | no | 好 hao = hc; 要 yao = yc |
| v | zh | ui, ü | ui / ü | **yes** | 追 zhui = vv; 水 shui = uv; 女 nü = nv; 鱼 mnemonic = ü phoneme (not a code yv) |
| b | b | in | in | no | 心 xin = xb; 音 yin = yb |
| n | n | iao | iao | no | 鸟 niao = nn; 能 neng = ng |
| m | m | ian | ian | no | 天 tian = tm; 面 mian = mm |

- **Keys with multiple distinct finals (8):** `o` (o, uo), `r` (uan, üan), `y` (un, ün), `s` (ong, iong), `k` (ing, uai), `l` (iang, uang), `x` (ia, ua), `v` (ui, ü).
- **Spelling-variant key:** `t` holds one final `üe` with written forms `ue`/`üe`/`ve`.
- **Keys with no initial role:** `a`, `e`, `o` (zero-initial handling only).
- **Initial/final role reuse:** `i` = ch + i; `u` = sh + u; `v` = zh + ui/ü; `y` = y + un/ün; `w` = w + ei. Key position disambiguates: key 1 is always the initial (or zero-initial placeholder), key 2 the final.

For app key labels, `tests/xiaohe-vectors.json` provides `keyLayout[]` with `initialRoles`, `finals`, `officialKeycap`, `multiFinal`, `spellingVariants`, `dualRole`, plus `sharedFinalKeys` and notes. Two rendering options are supported:
1. **Official keycap style** (recommended for beginners): `q iu`, `w ei`, `r uan`, `t ue/üe`, `y un`, `v ui/ü`, `o o/uo`, `s ong/iong`, `k uai/ing`, `l iang/uang`, `x ia/ua`; initial role shown separately (red in the official image).
2. **Phonological coverage** style: `r uan/üan`, `y un/ün`, etc. Document that `üan`→written `uan` and `ün`→written `un`.

---

## 4. Finals (34 keyed + `er` special)

`aliases` lists alternate names/spellings; `writtenForms` are the orthographic strings that occur in pinyin. The JSON `finals[]` also has 3–15 verified examples per final.

| Final | Key | Aliases / written forms | Examples (pinyin → code) |
|---|---|---|---|
| a | a | a | 他 ta→ta, 大 da→da, 妈 ma→ma, 沙 sha→ua, 查 cha→ia, 鸭 ya→ya, 挖 wa→wa |
| o | o | o | 波 bo→bo, 婆 po→po, 我 wo→wo, 窝 wo→wo, 摸 mo→mo |
| e | e | e | 歌 ge→ge, 河 he→he, 车 che→ie, 也 ye→ye, 夜 ye→ye |
| i | i | i | 你 ni→ni, 比 bi→bi, 知 zhi→vi, 吃 chi→ii, 是 shi→ui, 日 ri→ri, 字 zi→zi, 词 ci→ci, 思 si→si, 一 yi→yi |
| u | u | u | 不 bu→bu, 书 shu→uu, 出 chu→iu, 住 zhu→vu, 五 wu→wu, 鱼 yu→yu, 居 ju→ju, 去 qu→qu, 需 xu→xu |
| ü | v | ü, v | 女 nü→nv, 绿 lü→lv, 旅 lü→lv (after n/l only; j/q/x/y use `u`, see §8) |
| ai | d | ai | 来 lai→ld, 海 hai→hd, 白 bai→bd, 外 wai→wd |
| ei | w | ei | 北 bei→bw, 飞 fei→fw, 为 wei→ww, 美 mei→mw |
| ui | v | ui, uei | 水 shui→uv, 对 dui→dv, 会 hui→hv, 贵 gui→gv, 追 zhui→vv, 吹 chui→iv |
| ao | c | ao | 好 hao→hc, 高 gao→gc, 到 dao→dc, 老 lao→lc, 少 shao→uc, 朝 chao→ic, 要 yao→yc, 包 bao→bc |
| ou | z | ou | 有 you→yz, 手 shou→uz, 走 zou→zz, 周 zhou→vz, 抽 chou→iz, 头 tou→tz |
| iu | q | iu, iou | 秋 qiu→qq, 六 liu→lq, 九 jiu→jq, 牛 niu→nq, 丢 diu→dq, 秀 xiu→xq |
| ie | p | ie | 姐 jie→jp, 别 bie→bp, 铁 tie→tp, 写 xie→xp, 谢 xie→xp, 切 qie→qp |
| üe | t | üe, ue, ve | 月 yue→yt, 学 xue→xt, 决 jue→jt, 缺 que→qt, 雪 xue→xt, 略 lüe→lt, 虐 nüe→nt, 约 yue→yt, 越 yue→yt |
| an | j | an | 看 kan→kj, 山 shan→uj, 战 zhan→vj, 然 ran→rj, 眼 yan→yj, 万 wan→wj |
| en | f | en | 人 ren→rf, 门 men→mf, 本 ben→bf, 真 zhen→vf, 文 wen→wf, 问 wen→wf |
| in | b | in | 心 xin→xb, 金 jin→jb, 林 lin→lb, 民 min→mb, 音 yin→yb, 银 yin→yb |
| un | y | un, uen | 春 chun→iy, 论 lun→ly, 村 cun→cy, 顺 shun→uy, 润 run→ry, 尊 zun→zy, 混 hun→hy, 困 kun→ky, 孙 sun→sy, 准 zhun→vy, 纯 chun→iy |
| ün | y | ün, un | 军 jun→jy, 群 qun→qy, 训 xun→xy, 云 yun→yy, 运 yun→yy |
| ang | h | ang | 上 shang→uh, 张 zhang→vh, 方 fang→fh, 长 chang→ih, 王 wang→wh, 样 yang→yh, 脏 zang→zh, 藏 cang→ch, 桑 sang→sh |
| eng | g | eng | 更 geng→gg, 冷 leng→lg, 风 feng→fg, 等 deng→dg, 成 cheng→ig, 生 sheng→ug, 能 neng→ng, 翁 weng→wg |
| ing | k | ing | 明 ming→mk, 星 xing→xk, 听 ting→tk, 京 jing→jk, 青 qing→qk, 英 ying→yk, 影 ying→yk, 硬 ying→yk, 赢 ying→yk, 迎 ying→yk |
| ong | s | ong | 中 zhong→vs, 东 dong→ds, 红 hong→hs, 空 kong→ks, 松 song→ss, 龙 long→ls, 工 gong→gs, 同 tong→ts, 送 song→ss, 农 nong→ns, 宗 zong→zs |
| ia | x | ia | 家 jia→jx, 下 xia→xx, 夏 xia→xx, 俩 lia→lx, 恰 qia→qx |
| ua | x | ua | 花 hua→hx, 话 hua→hx, 瓜 gua→gx, 抓 zhua→vx, 刷 shua→ux, 华 hua→hx |
| uo | o | uo | 多 duo→do, 国 guo→go, 火 huo→ho, 说 shuo→uo, 桌 zhuo→vo, 错 cuo→co, 做 zuo→zo, 落 luo→lo |
| uai | k | uai | 快 kuai→kk, 坏 huai→hk, 帅 shuai→uk, 怪 guai→gk, 拽 zhuai→vk, 甩 shuai→uk |
| uan | r | uan | 关 guan→gr, 还 huan→hr, 船 chuan→ir, 转 zhuan→vr, 段 duan→dr, 乱 luan→lr, 短 duan→dr, 暖 nuan→nr, 算 suan→sr, 穿 chuan→ir, 软 ruan→rr, 宽 kuan→kr, 欢 huan→hr |
| üan | r | üan, uan | 元 yuan→yr, 远 yuan→yr, 全 quan→qr, 卷 juan→jr, 选 xuan→xr, 园 yuan→yr, 员 yuan→yr, 圆 yuan→yr, 愿 yuan→yr, 泉 quan→qr, 权 quan→qr, 劝 quan→qr |
| iao | n | iao | 鸟 niao→nn, 小 xiao→xn, 叫 jiao→jn, 桥 qiao→qn, 掉 diao→dn, 条 tiao→tn, 笑 xiao→xn, 苗 miao→mn, 料 liao→ln, 交 jiao→jn, 巧 qiao→qn, 标 biao→bn, 表 biao→bn, 票 piao→pn, 庙 miao→mn |
| ian | m | ian | 天 tian→tm, 见 jian→jm, 年 nian→nm, 点 dian→dm, 变 bian→bm, 先 xian→xm, 千 qian→qm, 面 mian→mm, 片 pian→pm, 电 dian→dm, 连 lian→lm, 建 jian→jm, 甜 tian→tm, 念 nian→nm, 脸 lian→lm |
| iang | l | iang | 两 liang→ll, 想 xiang→xl, 江 jiang→jl, 强 qiang→ql, 娘 niang→nl, 亮 liang→ll, 向 xiang→xl, 将 jiang→jl, 枪 qiang→ql, 墙 qiang→ql, 奖 jiang→jl, 香 xiang→xl, 乡 xiang→xl, 良 liang→ll, 量 liang→ll |
| uang | l | uang | 光 guang→gl, 黄 huang→hl, 床 chuang→il, 装 zhuang→vl, 双 shuang→ul, 窗 chuang→il, 广 guang→gl, 矿 kuang→kl, 狂 kuang→kl, 壮 zhuang→vl, 创 chuang→il, 爽 shuang→ul, 况 kuang→kl, 皇 huang→hl |
| iong | s | iong | 穷 qiong→qs, 熊 xiong→xs, 雄 xiong→xs, 兄 xiong→xs, 琼 qiong→qs, 窘 jiong→js, 炯 jiong→js, 胸 xiong→xs, 凶 xiong→xs; 用 yong→ys, 永 yong→ys, 勇 yong→ys, 涌 yong→ys, 泳 yong→ys (written ong, phonologically iong) |
| **er** | **null** | er | 儿 er→er, 而 er→er, 耳 er→er, 二 er→er, 尔 er→er, 洱 er→er — **special**, see §5 |

> **`on` / `ong` note:** `ong` is the written final after most initials (中 zhong→vs, 东 dong→ds); `iong` occurs after j/q/x (穷 qiong→qs, 熊 xiong→xs); `yong` is phonologically `iong` but written `ong` and encoded `ys` via the `y` initial + `ong` key.

---

## 5. Initials (23) and the zero-initial rule

### 5.1 Initial keys

| Initial | Key | Examples |
|---|---|---|
| b | b | 不 bu→bu, 白 bai→bd, 本 ben→bf, 边 bian→bm |
| p | p | 婆 po→po, 品 pin→pb, 平 ping→pk, 片 pian→pm |
| m | m | 妈 ma→ma, 门 men→mf, 明 ming→mk, 面 mian→mm |
| f | f | 法 fa→fa, 飞 fei→fw, 风 feng→fg, 分 fen→ff |
| d | d | 大 da→da, 到 dao→dc, 等 deng→dg, 东 dong→ds |
| t | t | 他 ta→ta, 天 tian→tm, 听 ting→tk, 头 tou→tz |
| n | n | 你 ni→ni, 年 nian→nm, 鸟 niao→nn, 能 neng→ng |
| l | l | 路 lu→lu, 两 liang→ll, 林 lin→lb, 六 liu→lq |
| g | g | 古 gu→gu, 高 gao→gc, 更 geng→gg, 国 guo→go |
| k | k | 哭 ku→ku, 看 kan→kj, 空 kong→ks, 快 kuai→kk |
| h | h | 河 he→he, 好 hao→hc, 红 hong→hs, 花 hua→hx |
| j | j | 居 ju→ju, 家 jia→jx, 见 jian→jm, 军 jun→jy |
| q | q | 七 qi→qi, 去 qu→qu, 秋 qiu→qq, 全 quan→qr |
| x | x | 西 xi→xi, 需 xu→xu, 心 xin→xb, 学 xue→xt |
| zh | v | 知 zhi→vi, 中 zhong→vs, 张 zhang→vh, 住 zhu→vu |
| ch | i | 吃 chi→ii, 出 chu→iu, 车 che→ie, 床 chuang→il |
| sh | u | 是 shi→ui, 书 shu→uu, 水 shui→uv, 双 shuang→ul |
| r | r | 人 ren→rf, 日 ri→ri, 热 re→re, 让 rang→rh |
| z | z | 字 zi→zi, 早 zao→zc, 在 zai→zd, 走 zou→zz |
| c | c | 词 ci→ci, 草 cao→cc, 菜 cai→cd, 错 cuo→co |
| s | s | 思 si→si, 三 san→sj, 送 song→ss, 算 suan→sr |
| y | y | 也 ye→ye, 要 yao→yc, 有 you→yz, 用 yong→ys, 月 yue→yt, 元 yuan→yr, 云 yun→yy, 鱼 yu→yu |
| w | w | 我 wo→wo, 五 wu→wu, 外 wai→wd, 万 wan→wj, 王 wang→wh, 文 wen→wf, 翁 weng→wg, 为 wei→ww |

### 5.2 Zero-initial rule (official)

From 看云 1.1 and the official help 零声母 article:

> 本方案以韵母首字母为零声母，即把韵母的首字母当作声母。
> 单字母韵母，零声母 + 韵母所在键：啊＝aa，哦=oo，额=ee。
> 双字母韵母，零声母 + 韵母末字母（表现形式同全拼）：爱＝ai，恩=en，欧=ou。
> 三字母韵母，零声母 + 韵母所在键：昂＝ah。

Compactly: **single-letter a/o/e double; two-letter ai/ei/ao/ou/an/en/er keep full pinyin; three-letter ang→ah, eng→eg.**

| Zero-initial | Code | Rule | Examples | Rime alias (compat only) |
|---|---|---|---|---|
| a | aa | a+a | 啊, 阿 | — |
| o | oo | o+o | 哦, 噢 | — |
| e | ee | e+e | 鹅, 饿 | — |
| ai | ai | two-letter, keep full pinyin | 爱, 哀 | ad |
| ei | ei | two-letter | 诶 | ew |
| ao | ao | two-letter | 奥, 熬 | ac |
| ou | ou | two-letter | 欧, 偶 | oz |
| an | an | two-letter | 安, 按 | aj |
| en | en | two-letter | 恩, 嗯 (en reading) | ef |
| er | er | two-letter / **special** | 儿, 而, 耳, 二, 尔, 洱 | — |
| ang | ah | a + final key h | 昂, 盎 | — |
| eng | eg | e + final key g | 鞥 (rare) | — |

Notes:
- The official help lists exactly these 12 zero-initial syllables: **a, o, e, ai, ei, ao, ou, an, en, er, ang, eng** (the order in `5_3lingshengmu.html` is a, an, ai, ao, ang, e, en, ei, er, eng, o, ou).
- **`er` is special:** it is not one of the 34 keyed finals and has no key. It is zero-initial-only (no standard initial+er syllable); the two-letter rule gives `er` (e zero-initial + literal r). Official 10.9c: 而 `er`, 儿 `erp`, 耳 `era`, 二 `eraa`; Rime `er→er`; xhup 而 `er~al`, 耳 `er~aa`.
- **Rime compatibility aliases:** Rime's algebra `derive/^([aoe])([ioun])$/$1$1$2/` + final xforms derive `ad/ew/ac/oz/aj/ef` and its preedit maps them back (`xform/([aoe])\1(\w)/$1$2/`). These are **not** official: the official rule keeps two-letter forms, and official 10.9c / xhup have **zero** `ad/aj/ac/ew/oz/ef` prefixes. Vectors use `ai/ei/ao/ou/an/en` and put Rime aliases in `codeAliases`.
- `eng` zero-initial is rare: 鞥 (ēng) is absent from official 10.9c primary/full; xhup has `eg~gc`; Rime maps `eng→eg`; the official help lists eng. Included as `eg`.
- `o` vs `uo`: both share key `o`. `bo/po/mo/fo/wo` use `o`; `duo/tuo/nuo/luo/guo/kuo/huo/zhuo/chuo/shuo/ruo/zuo/cuo/suo` use `uo`.
- `ê` (诶/欸) is not in the official 12; standard IMEs encode 诶 as `ei` (and 欸 as `ai`/`ei`); see §9.

---

## 6. The y/w rule (resolved)

**Rule:** y and w are initials. Key 1 is `y` or `w`; key 2 is the **orthographic remainder** (the letters after y/w) mapped through the final table. Equivalently: the pinyin's y/w is not stripped to apply zero-initial rules, and the glide is absorbed into the y/w key.

This is confirmed by:
- Official 10.9c prefixes: y-initial codes are `ya, yb, yc, ye, yh, yi, yj, yk, yo, yr, ys, yt, yu, yy, yz`; w-initial codes are `wa, wd, wf, wg, wh, wj, wo, wu, ww`. There is **no** `yv`, `we`, `wi`, etc.
- Rime flypy algebra: `y`/`w` are untouched; the standard final rules apply to the remainder (`yao` → `(.)ao$` → `yc`; `wai` → `(.)ai$` → `wd`; `weng` → `(.)eng$` → `wg`; `yong` → `i?ong$` → `ys`; `yun` → `un$` → `yy`; `yue` → `[uv]e$` → `yt`; `yuan` → `uan$` → `yr`; `yu` remains `yu`).
- 整体认读 table (Bilibili 小小输入法): `yi yi, wu wu, yu yu, ye ye, yue yt, yuan yr, yin yb, yun yy, ying yk`; plus `zhi vi, chi ii, shi ui, ri ri, zi zi, ci ci, si si`.
- xhup and official code table for every target character below.

### 6.1 y series

| Pinyin | Code | Examples (official/xhup verified) | Remainder → key |
|---|---|---|---|
| yi | **yi** | 一 yiaa | i → i |
| ya | **ya** | 鸭 yajn, 压 yaid, 牙 yaap | a → a (trap: not x/ia) |
| ye | **ye** | 也 yev/yevv, 夜 yewn | e → e (trap: not p/ie) |
| yao | **yc** | 要 ycxn | ao → c |
| you | **yz** | 有 yzuo, 又 yzvn, 由 yzla | ou → z |
| yan | **yj** | 眼 yjog, 严/言/烟 (y+an) | an → j |
| yin | **yb** | 音 yblo, 银 yb… | in → b |
| yang | **yh** | 样 yhmy, 羊/阳/央 (y+ang) | ang → h |
| ying | **yk** | 英 ykcy, 影/硬/赢/迎 (y+ing) | ing → k |
| yong | **ys** | 用 yskl, 永 ysdn, 勇/涌/泳 | ong → s (phono iong) |
| yu | **yu** | 鱼 yuda, 雨 yuad, 与 yuaa, 玉 yuwd, 语 yuyk | u → u (phono ü; **not yv**) |
| yue | **yt** | 月 ytka, 约 yts, 越 yt… | ue → t (phono üe) |
| yuan | **yr** | 元 yree, 远 yrze, 园/员/圆/愿 | uan → r (phono üan) |
| yun | **yy** | 云 yyes, 运 yyzs | un → y (phono ün) |
| yo | **yo** | 哟 yoku, 唷 yoko | o → o |

### 6.2 w series

| Pinyin | Code | Examples | Remainder → key |
|---|---|---|---|
| wa | **wa** | 挖 wafv, 蛙 wait, 娃 want | a → a (not x/ua) |
| wo | **wo** | 我 wop/wopd, 握 woft, 窝 wobn, 卧 woib, 沃 wody | o → o (phono uo) |
| wai | **wd** | 外 wdxb, 歪 wdbv | ai → d (trap: not k/uai) |
| wei | **ww** | 为 wwdd, 位/未/味/卫/微/威/维 (w+ei) | ei → w |
| wan | **wj** | 万 wjap, 晚 wjov, 完 wjbe, 碗 wjuv, 湾 wjdg | an → j |
| wen | **wf** | 文 wfwx, 问 wfmk, 温 wfdm, 稳 wfhx, 闻 wfme | en → f |
| wang | **wh** | 王 what, 网 whkx, 往 whiv, 望 whww, 忘 whwx | ang → h |
| weng | **wg** | 翁 wgbx, 嗡 wgkx | eng → g |
| wu | **wu** | 五 wuaa, 无 wuay, 物 wunw, 武 wuav, 务 wuwl, 舞 wupl | u → u |

### 6.3 Required tricky cases — explicit confirmation

| Character | Pinyin | Code | Status |
|---|---|---|---|
| 也 / 夜 | ye | **ye** | confirmed |
| 要 | yao | **yc** | confirmed |
| 有 / 又 / 由 | you | **yz** | confirmed |
| 眼 | yan | **yj** | confirmed |
| 样 | yang | **yh** | confirmed |
| 用 | yong | **ys** | confirmed |
| 外 | wai | **wd** | confirmed |
| 万 | wan | **wj** | confirmed |
| 王 | wang | **wh** | confirmed |
| 文 | wen | **wf** | confirmed |
| 翁 | weng | **wg** | confirmed |
| 为 | wei | **ww** | confirmed |
| 我 | wo | **wo** | confirmed |
| 五 | wu | **wu** | confirmed |
| 一 | yi | **yi** | confirmed |
| **鱼 / 雨 / 与 / 玉 / 语** | yu | **yu** | **corrected from yv**; see §8.3 |
| 月 | yue | **yt** | confirmed |
| 元 | yuan | **yr** | confirmed |
| 云 | yun | **yy** | confirmed |
| 英 | ying | **yk** | confirmed |
| 爱 | ai | **ai** | confirmed (not ad) |
| 安 | an | **an** | confirmed (not aj) |
| 昂 | ang | **ah** | confirmed |

### 6.4 Why 鱼=yu and not yv (the central contradiction)

The task brief said `鱼/雨 = yu → yv`. Authoritative 小鹤 behavior is **`yu`**:

1. **Official 10.9c code table:** 鱼 **yuda**, 与 **yuaa**, 雨 **yuad**, 玉 **yuwd**, 语 **yuyk**; 句 **jubk**, 去 **quts**, 需 **xuye**; 居 **ju…**. Across **13,414** single-char official entries there are **zero** prefixes `jv`, `qv`, `xv`, `yv` (and zero `ad/aj/ac/ew/oz/ef`). xhup (52,054 entries) agrees: 鱼 `yu~da`, 与 `yu~aa`, 雨 `yu~ad`; zero such prefixes.
2. **Official key map:** `v` is labelled `ui` / `ü` with mnemonic 追 / 鱼. This labels the **ü phoneme** (needed for nü=nv, lü=lv, lüe=lt, nüe=nt), not a code `yv`. The official 音码 of 鱼 is `yu`; `鱼` is the example for the ü sound, not for a `yv` spelling.
3. **看云 1.1 zero-initial rule / 整体认读:** `yu` is in the 16 整体认读音节 (`yu→yu`, `yue→yt`, `yuan→yr`, `yin→yb`, `yun→yy`, `ying→yk`), alongside `yi→yi`, `wu→wu`, `ye→ye`. Bilibili 小小输入法 states explicitly: “ü 与 j、q、x、y 在一起使用时应写作 ju、qu、xu、yu”.
4. **汉语拼音方案:** “ü 行的韵母跟声母 j，q，x 拼的时候，写成 ju（居），qu（区），xu（虚），ü 上两点也省略；但是跟声母 n，l 拼的时候，仍然写成 nü（女），lü（吕）。” Zero-initial ü row: “写法是 yu（迂），yue（约），yuan（冤），yun（晕），ü 上两点省略。”
5. **Rime flypy:** dictionary spellings are `yu/ju/qu/xu`; `derive/^([jqxy])u$/$1v/` only *adds* `yv/jv/qv/xv` as accepted alternatives; preedit maps them back (`xform/([jqxy])v/$1u/`). So Rime's canonical display is `yu`; `yv` is an alias.
6. **Independent implementations/issues:** zhiyi_ime #49 and qingjian #422 both document that 小鹤 tables generate `yu/ju/qu/xu` and that `yv/jv/qv/xv` are compatibility additions (accepted by Sogou/WeChat/Rime, not generated by the official table).

**Conclusion:** use `yu` as the canonical code for 鱼/雨/与/玉/语; accept `yv` as an optional input alias only. Likewise `ju/qu/xu` canonical; `jv/qv/xv` optional aliases. The same logic does **not** create `jve/qve/...`: `jue=jt`, `que=qt`, `xue=xt`, `yue=yt`, `juan=jr`, `jun=jy` (Rime and official agree; no v-alias there).

---

## 7. Other code collisions and traps

Because 26 keys hold 23 initials + 34 finals, many 2-letter codes look like another initial. **Position disambiguates**: key 1 is always the initial (or zero-initial), key 2 the final. Learn these:

| Pinyin | Code | Why |
|---|---|---|
| zhi | **vi** | zh→v + i; v is zh here, not ü |
| chi | **ii** | ch→i + i; i is both ch key and i key |
| shi | **ui** | sh→u + i; u is both sh key and u key |
| ri / zi / ci / si | **ri / zi / ci / si** | 整体认读; final i on key i |
| che | **ie** | ch→i + e→e; **not** the `ie` final (key p) |
| chu | **iu** | ch→i + u→u; **not** the `iu` final (key q) |
| shu | **uu** | sh→u + u→u |
| zhu | **vu** | zh→v + u→u |
| shui | **uv** | sh→u + ui→v |
| zhui | **vv** | zh→v + ui→v |
| chui | **iv** | ch→i + ui→v |
| shuo | **uo** | sh→u + uo→o |
| zhuo | **vo** | zh→v + uo→o |
| zhua | **vx** | zh→v + ua→x |
| chuang | **il** | ch→i + uang→l |
| shuang | **ul** | sh→u + uang→l |
| zhuang | **vl** | zh→v + uang→l |
| guang / huang | **gl / hl** | g/h + uang→l |
| liang | **ll** | l + iang→l |
| xiang / jiang / qiang / niang | **xl / jl / ql / nl** | x/j/q/n + iang→l |
| kuai | **kk** | k + uai→k |
| huai / shuai / guai / zhuai | **hk / uk / gk / vk** | h/sh/g/zh + uai→k |
| zang | **zh** | z + ang→h; **not** the zh initial |
| cang | **ch** | c + ang→h; **not** the ch initial |
| sang | **sh** | s + ang→h; **not** the sh initial |
| neng | **ng** | n + eng→g; official 2-code for 能; distinct from syllabic nasal `ng` (edge case) |
| kuang | **kl** | k + uang→l |
| jia / xia | **jx / xx** | j/x + ia→x |
| hua / zhua | **hx / vx** | h/zh + ua→x |
| jiang | **jl** | j + iang→l |
| yao / you / wai / wan / wang | **yc / yz / wd / wj / wh** | y/w initial + orthographic remainder |
| ya / wa / yo | **ya / wa / yo** | single-letter remainder uses its own key; not x/c/s |
| 爱 / 安 / 昂 | **ai / an / ah** | zero-initial rule; not ad/aj/ang |

These are all covered by `syllables[]` and highlighted in `tricky[]` with per-character official/xhup evidence.

---

## 8. ü after n/l vs j/q/x/y (canonical) and compatibility aliases

### 8.1 Canonical rules

| Context | Spelling | Code | Examples |
|---|---|---|---|
| n + ü | nü (ASCII `nv`) | **nv** | 女 nü→nv; 虐 nüe→nt |
| l + ü | lü (ASCII `lv`) | **lv** | 绿 lü→lv; 旅 lü→lv; 略 lüe→lt |
| n/l + üe | nüe/lüe (ASCII `nve/lve`) | **nt / lt** | 虐 nüe→nt; 略 lüe→lt |
| j/q/x/y + u | ju/qu/xu/yu | **ju/qu/xu/yu** | 居 ju→ju, 句 ju→ju; 去 qu→qu; 需 xu→xu; 鱼 yu→yu, 雨 yu→yu |
| j/q/x/y + ue | jue/que/xue/yue | **jt/qt/xt/yt** | 决 jue→jt; 缺 que→qt; 学 xue→xt; 月 yue→yt |
| j/q/x/y + uan | juan/quan/xuan/yuan | **jr/qr/xr/yr** | 卷 juan→jr; 全 quan→qr; 选 xuan→xr; 元 yuan→yr |
| j/q/x/y + un | jun/qun/xun/yun | **jy/qy/xy/yy** | 军 jun→jy; 群 qun→qy; 训 xun→xy; 云 yun→yy |

Only **bare ü** changes key depending on the initial: `v` after n/l, `u` after j/q/x/y. `üe→t`, `üan→r`, `ün→y` are the same key regardless of spelling. Since `üan`/`ün` never occur after n/l, the written forms are always `uan`/`un`; `üe` occurs written `ue` (after j/q/x/y) and `üe`/`ve` (after n/l).

### 8.2 Compatibility aliases (input only)

| Alias | Accepted by | Canonical | Notes |
|---|---|---|---|
| `jv/qv/xv/yv` for `ju/qu/xu/yu` | Rime flypy (`derive/^([jqxy])u$/$1v/`); Sogou/WeChat 小鹤; zhiyi_ime ≥1.7.1; qingjian #422 | `ju/qu/xu/yu` | Official 10.9c/xhup have **0** `jv/qv/xv/yv` prefixes. Vectors mark `codeAliases`. |
| `ad/ew/ac/oz/aj/ef` for `ai/ei/ao/ou/an/en` | Rime flypy (`derive/^([aoe])([ioun])$/$1$1$2/` + xforms; preedit maps back) | `ai/ei/ao/ou/an/en` | Official rule, 10.9c, xhup, feihe keep two-letter forms. Vectors mark `codeAliases`. |
| `ng` for `on/og` (嗯/唔) | xhup | official `on`/`og` | Edge only; see §9. |
| `m/n/ng` literal | Rime flypy algebra (dictionary-dependent) | official `om/on/og` | Edge only; see §9. |

**Engine guidance:** canonical output = official. Accept aliases on input, canonicalize immediately. Do not emit `yv/jv/qv/xv` or `ad/aj/...` as display codes. If a consumer uses an alias as its own canonical, tests can still pass by consulting `codeAliases`, but that diverges from official 小鹤.

### 8.3 What sources say about `鱼` and the v key

- Official key map: `V zh 追 / ui / ü`, with 鱼 printed next to `ü`; the mnemonics are “追鱼” for `v` (追 = zhui, 鱼 = the ü sound). This is a **phoneme mnemonic**; it does not override the orthographic rule that y+ü is written `yu`.
- Official 10.9c: 鱼 `yuda`; 与 `yuaa`; 雨 `yuad`; 玉 `yuwd`; 语 `yuyk`. No `yv`.
- Official help `2_4lz.html`: 玉 `yuwd`, 屿 `yuey` (yǔ), 律 `lviy`, 具 `juqb`, 却 `qtte`, 雪 `xtye`.
- Rime: `yu` in dictionary; `yv` derived. zhiyi/qingjian: official tables `yu`; v variants are compatibility.

---

## 9. Edge cases and non-core material

### 9.1 `er`

- Not a keyed final; no key. One of the 12 zero-initial syllables; two-letter zero-initial rule → `er` (e zero-initial + literal r).
- Examples: 儿 `erp`, 而 `er`, 耳 `era`, 二 `eraa`, 尔 `erd`, 洱 `erde` (official 10.9c); xhup 而 `er~al`, 儿 `er~pv`, 耳 `er~aa`, 二 `er~aa`, 尔 `er~dx`, 洱 `er~de`; Rime `er→er`.
- No standard initial+`er` syllable exists. `er` is in `finals[]` with `key: null` and in `zeroInitials[]`.

### 9.2 `yo` and `lo`

- **哟 / 唷** = `yo`: y initial + o key. Official 10.9c 哟 `yoku`, 唷 `yoko`; xhup `yo~ku`, `yo~ko`. Not `yc`/`ys`.
- **咯** = `lo`: l + o key. 咯 has readings ge/ka/lo/luo; official 10.9c 咯 `lok`/`lokk`; xhup `lo~kk`. `luo` (罗/落/…) also maps to `lo` because key `o` holds `o/uo`.

### 9.3 Syllabic nasals / interjections (`m`, `n`, `ng`, `hm`, `hng`)

Official 10.9c has **special codes** `m→om`, `n→on`, `ng→og` (also reflected in Seng-Jik’s README “成音节鼻音 m/n/ng → om/on/og（官方特殊码）”). Rime flypy **does not** implement these; its algebra leaves `m/n/ng` literal, and its luna dictionary has different readings. xhup uses `ng` for 嗯/唔. Therefore these are **not** in core `syllables[]`; they are documented in `edgeCases` with per-source codes.

| Character | Reading | Official 10.9c | xhup | Rime/luna | pypinyin |
|---|---|---|---|---|---|
| 呣 | m | `om` (`omk/omkm`); mou→`mz` | `om` | mou/mu → mz/mu; no m | m/mou |
| 呒 | m | `om` (`omkw`); fu→fu | `om` | fu | wu/m |
| 嗯 | n / ng | `on` (n), `og` (ng), also `en` (`enk`/`enkx`) | `en`, `ng` | en/eng → en/eg | n/ng |
| 唔 | ng / m / n | `on`, `og`, also `wu` | `en`, `ng`, `wu` | mu/wu | wu/ng/m/n |
| 哼 | hng | `hg` (heng; hng folded into heng) | `hg` | heng → hg | heng/hng |
| 噷 | hm | not in 10.9c | not in xhup | hen/xin | xin/hen/hm |

Core vectors: 嗯 appears as `en`→`en`, 哼 as `heng`→`hg`, 哟/唷 as `yo`, 咯 as `lo`. 呣/唔 and the n/ng/m interjection readings are edgeCases only. If the engine supports interjections, use official `om/on/og`; document that Rime/xhup differ.

### 9.4 `ê` / 诶 / 欸

- `ê` is not in the official 12 zero-initial syllables.
- Core: 诶 → `ei` (xhup `ei~yu`, luna/pypinyin `ei`; absent from official 10.9c primary/full). Rime also derives `ew` (alias only).
- 欸 (ai/ei/ê/xie) is documented in `edgeCases` but **not** in core vectors (pinyin-pro defaults it to ǎi; context rules vary). Official 10.9c has 欸 `ei`, `ais`, `eis`; xhup `ai~sr`, `ei~sr`.

### 9.5 Rare / dialectal syllables outside the official 412-prefix inventory

The rules can encode these, but official 10.9c (412 prefixes) and xhup core (412) do not contain them; xhup ext has 414 prefixes (union 418):

`biang→bl`, `bong→bs`, `cei→cw`, `din→db`, `fiao→fn`, `fong→fs`, `len→lf`, `nia→nx`, `nun→ny`, `pia→px`, `rua→rx`, `sei→sw`, `wong→ws`, `yai→yd`.

The only standard zero-initial item here is `eng→eg` (鞥), supported by official help + xhup + Rime. Do not require the others in core tests.

### 9.6 Official-source anomalies

- **鹤:** official 10.9c primary contains an irregular 2-code `eh` for 鹤 **alongside** regular `hedn` (official help: 鹤 `hedn`; xhup `he~dn`/`he~hn`). This is the only official prefix not explained by the scheme; treat `eh` as a one-off special/top-up code, not as a rule (`he` is canonical).
- **乐:** official `lc`/`lcp`/`lcpd` is legitimate: 乐 is polyphonic (lè→`le`, yuè→`yt`, lào→`lc` as in 乐亭, yào→`yc`); xhup `lc~pd`/`le~pd`/`yc~pd`/`yt~pd`. Not an error.
- **10.9c omissions:** 诶, 鞥, 泳 are absent from primary/full but present in xhup (泳 `ys`; 诶 `ei`; 鞥 `eg`) and covered by the rules; see §9.4–9.5.
- **Verification result:** 13,414 official single-char entries → 13,404 match pypinyin+luna via the rules; 10 mismatches: 鹤 `eh`, 漦 `siw`/`siwu`, 㧑 `wwfw`, 谌 `ufyv` (谌 shèn→`uf`), 棤 `qtmo`, 乐 `lcp`/`lcpd` (lào), 䐃 `jsoh`, 酂 `crne` — rare/alternate readings or the one-off 鹤 `eh`. No rule disagreement.
- **xhup:** 52,054 entries; 0 `jv/qv/xv/yv/ad/aj/ac/ew/oz/ef`; 107 core entries differ from pypinyin+luna (rare/polyphone data quirks); all target characters in this JSON match both official 10.9c and xhup.

### 9.7 Polyphony

Vectors state the pinyin explicitly; tests should encode the given pinyin, not re-derive it from the character. Examples: 乐 lè→`le`, yuè→`yt`, lào→`lc`, yào→`yc`; 约 yuē→`yt`, yāo→`yc`; 长 cháng→`ih`, zhǎng→`vh`; 还 hái→`hd`, huán→`hr`; 曾 céng→`cg`, zēng→`zg`; 嗯 en→`en`, n→`on`, ng→`og`. Engine char→pinyin conversion must resolve context (e.g. 乐/约/长/还/曾/谁). Note: vectors encode 还 as huán→`hr` and 曾 as zēng→`zg`; a char-level converter's context defaults (e.g. 还 hái, 曾 céng) can differ, so tests should feed the vector's pinyin rather than re-deriving it from `char`.

---

## 10. Test vectors: format and usage

File: [`tests/xiaohe-vectors.json`](../tests/xiaohe-vectors.json) (≈297 KB). Canonical sources for every entry are embedded in `tricky[].evidence`, `zeroInitials[].evidence`, `finals[].examples`, and the top-level `verification`/`sources`.

### 10.1 Top-level keys

| Key | Content |
|---|---|
| `scheme`, `schemeName`, `longName`, `version`, `generatedAt`, `description` | identity |
| `canonicalRules` | compact rule summary |
| `finals[]` | 35 entries: 34 keyed finals + `er` special; each has `final`, `key`, `aliases`, `writtenForms`, `keycapLabel`, `sharedKey`, `keyMates`, `examples[]` (≥3 each), optional `note` |
| `initialKeys` | 23 initials → key |
| `writtenFinalKeys` | written final → key (direct encoder lookup) |
| `sharedFinalKeys` | key → final list for multi-final keys |
| `keyLayout[]` | 26 keys: `initialRoles`, `finals`, `officialKeycap`, `multiFinal`, `spellingVariants`, `dualRole`, `note` |
| `syllables[]` | **477** vectors (451 initial-bearing + 26 zero-initial); every final ≥3 examples, all 23 initials, all 12 zero initials |
| `zeroInitials[]` | 12 canonical zero-initial entries with `examples`, `rule`, `codeAliases`, `evidence` |
| `tricky[]` | **133** curated cases with `category`, `rule`, `note`, `codeAliases`, `evidence` |
| `edgeCases[]` | 8 groups: er, yo, lo, syllabic nasals, ê, rare/dialectal, official anomalies, polyphony |
| `compatibility` | official canonical vs Rime/Sogou/WeChat aliases; interjection source differences; engine guidance |
| `correctionsToBrief[]` | the five brief items and their resolution/evidence |
| `verification` | counts, corroboration stats, official/xhup stats, Rime alias analysis |
| `sources[]` | 20 cited sources with URLs and what each supports |
| `notes[]` | field semantics and usage caveats |

### 10.2 `syllables[]` fields

```json
{
  "pinyin": "yue", "pinyinAscii": "yue", "char": "月",
  "initial": "y", "final": "üe", "writtenFinal": "ue",
  "initialKey": "y", "finalKey": "t", "code": "yt",
  "zeroInitial": false
}
```

- `pinyin`: standard full pinyin (`ü` kept in `nü/lü/lüe/nüe`); `pinyinAscii`: ü→v (`nv/lv/lve/nve`; same otherwise).
- `initial`: one of the 23 initials, or `""` for zero-initial.
- `final`: canonical final-table name; `writtenFinal`: actual orthographic remainder (e.g. 月 `ue` vs `üe`; 元 `uan` vs `üan`; 云 `un` vs `ün`; 学 `ue` vs `üe`; 女 `ü`; 鱼 `u`; 要 `ao`; 用 `ong`; 也 `e`).
- `initialKey`, `finalKey`: the two pressed keys. **`code === initialKey + finalKey` for every entry.**
  - Non-zero: `initialKey = initialKeys[initial]`, `finalKey = FINAL_KEYS[final]`.
  - Zero-initial: `initialKey` is the zero-initial first key (a/e/o) and `finalKey` is the **literal second pressed key** — 爱 `ai`: `initialKey=a, finalKey=i` (not the ai key `d`!); 昂 `ah`: `a+h`; 儿 `er`: `e+r`. `zeroInitial: true` and `final` = whole syllable mark this; use `code` for encoding.
- `phonologicalFinal` (optional): present when the linguistic final differs from `final`: y/w glides (要 `ao→iao`, 也 `e→ie`, 有 `ou→iou`, 用 `ong→iong`, 外 `ai→uai`, 万 `an→uan`, 王 `ang→uang`, 文 `en→uen`, 翁 `eng→ueng`, 为 `ei→uei`, 我 `o→uo`, 鸭 `a→ia`, 挖 `a→ua`) and jqxy-u (鱼/居/去/需 `u→ü`). 月/元/云 already have `final=üe/üan/ün`, so no separate field is needed.
- `codeAliases` (optional): compatibility aliases only (`yv` for 鱼/雨/与/玉/语; `jv` for 居/句; `qv` for 去; `xv` for 需; `ad/ew/ac/oz/aj/ef` for zero-initial 爱/诶/奥/欧/安/恩). **Never canonical.** Some engines may accept them on input.
- `note` (optional): special cases.

### 10.3 `tricky[]` fields

`pinyin`, `char`, `category`, `initial`, `final`, `writtenFinal`, `initialKey`, `finalKey`, `code`, `rule`, optional `phonologicalFinal`, `codeAliases`, `note`, and `evidence` (official 10.9c code(s) with 音码, xhup code(s), Rime flypy accepted codes). E.g. 鱼: code `yu`, `codeAliases: ["yv"]`, evidence `official-10.9c: 鱼 yud/yuda (音码 yu)`, `xhup: 鱼 yu~da`, `rime-flypy: yu → yu/yv`.

### 10.4 `zeroInitials[]` fields

`pinyin`, `char`, `initial: ""`, `final` (whole syllable), `writtenFinal`, `initialKey`, `finalKey`, `code`, `zeroInitial: true`, `examples`, `rule`, optional `codeAliases`/`note`/`evidence`. `code` is authoritative; for zero-initial the two keys are the pressed keys and are not `initialKeys[initial] + FINAL_KEYS[final]` (e.g. 爱 `ai`: pressed `a`+`i`, while the ai final key is `d`).

### 10.5 Suggested assertions for the engine

```js
// For every syllable / zeroInitial / tricky entry:
assert(entry.code === entry.initialKey + entry.finalKey);
if (!entry.zeroInitial) {
  assert(entry.initialKey === initialKeys[entry.initial]);
  assert(entry.finalKey  === writtenFinalKeys[entry.final] || entry.finalKey === FINAL_KEYS[entry.final]);
  assert(entry.initialKey + entry.finalKey === entry.code);
  // writtenFinal is display orthography (ü), pinyinAscii uses v: normalize ü→v when comparing.
  assert(entry.writtenFinal.replace(/ü/g, 'v') === stripInitial(entry.pinyinAscii));
  // engine canonical output must equal entry.code
} else {
  assert(entry.initial === "");
  assert(entry.code === zeroInitialCode(entry.pinyin));
  // entry.initialKey/finalKey are the two pressed keys (not initialKeys[]/FINAL_KEYS[] lookups)
}
// Optional compatibility: if engine accepts aliases, canonicalize each alias to entry.code.
```

Coverage is enforced by the builder: 35 finals (each ≥3 examples), 23 initials, 12 zero initials, 26 key-layout keys, 477 syllable vectors, 133 tricky vectors; 474/477 syllables corroborated by **both** official 10.9c and xhup; 3 xhup-only (泳 `ys`, 诶 `ei`, 鞥 `eg`); 0 uncorroborated.

---

## 11. Verification methodology and results

Scripts under `tools/mapping-check/`:

- `xiaohe_map.py` — reference rules, canonical final mapping, Rime algebra replica.
- `candidates.py` — curated `(pinyin, char)` list (477 pairs; 欸 deliberately excluded from core).
- `verify_mapping.py` — compares all sources; writes `research/report-verify.txt`.
- `build_vectors.py` — validates every candidate against pypinyin + luna + official 10.9c + xhup, builds JSON, asserts invariants; writes `tests/xiaohe-vectors.json`.
- `research/` — snapshots of official 10.9c tables, xhup core/ext, Rime luna, Rime flypy schema, official help CHM extracted HTML, official key map images, and the reports (`report-verify.txt`, `report-official.txt`, `report-edge.txt`).

Results (2026-12-30):

| Check | Result |
|---|---|
| Candidate vectors | 477 all encodable; every intended pinyin present in pypinyin or luna; every code corroborated by official 10.9c and/or xhup (474 both, 3 xhup-only, 0 neither) |
| Official 10.9c table | 13,414 single-char entries; 412 prefixes; 13,404 match pypinyin+luna via the rules; 10 mismatches (rare readings + one-off 鹤 `eh`) |
| Official alias prefixes | `jv/qv/xv/yv/ad/aj/ac/ew/oz/ef` = **0** |
| xhup 2026-01 | 52,054 entries (9,792 core + 42,262 ext); 418 prefixes union; alias prefixes = **0**; target characters all match |
| Rime algebra | canonical accepted; extra aliases: `ai→ad`, `ei→ew`, `ao→ac`, `ou→oz`, `an→aj`, `en→ef`, `ju→jv`, `qu→qv`, `xu→xv`, `yu→yv`; `m/n/ng` left literal |
| Vector coverage | 35 finals (each 3–15 examples), 23 initials, 12 zero initials, 477 syllables (26 zero-initial), 133 tricky, 8 edge groups, 26 key-layout keys |
| Invariant | `code === initialKey + finalKey` for 477 syllables, 12 zero initials, 133 tricky; non-zero `finalKey === FINAL_KEYS[final]`; `final` always in the 35-final table |

Reproduce:

```powershell
$py = 'python'
& $py tools/mapping-check/verify_mapping.py   # source comparison report
& $py tools/mapping-check/build_vectors.py    # rebuild + assert vectors
```

(Scripts resolve most paths relative to their own location. For a fresh clone, install `pypinyin` (e.g. `pip install pypinyin`) and add the research snapshots described in `tools/mapping-check/README.md`; the app runtime does not depend on Python or these research files.)

---

## 12. Remaining ambiguities / open points

1. **Interjection policy (m/n/ng).** Official 10.9c uses `om/on/og`; Rime passes `m/n/ng` literally; xhup uses `ng` for 嗯/唔; luna lacks the m reading. Vectors keep them out of core. Recommended: engine ignores or implements official `om/on/og`; do not fail core tests on interjections.
2. **Source omissions.** 诶, 鞥, 泳 (and 呣/唔 specials) are absent from official 10.9c primary/full; xhup covers them. Vectors include 诶, 鞥, 泳 with xhup-only corroboration and note.
3. **Official anomaly 鹤 `eh`.** One-off; excluded from rules. `he` is canonical.
4. **Rime aliases vs official.** Rime/Sogou/WeChat accept `yv/jv/qv/xv` and Rime derives `ad/ew/ac/oz/aj/ef`. This spec treats them as optional input aliases; canonical output is official. If product wants Rime-style canonical, that is a deliberate divergence — flag it, and use `codeAliases` for tests.
5. **Keycap labels for r/y.** Official keycap prints `uan`/`un`; phonological coverage is `uan/üan` and `un/ün`. The app should choose one label style and explain the ü-written-as-u convention; JSON has both `final` and `writtenFinal` + `keyLayout`.
6. **Polyphony / char→pinyin.** Vectors specify pinyin; engine's char-level pinyin conversion needs context rules (乐, 约, 长, 还, 谁, 嗯, 欸). 欸 is deliberately excluded from core vectors due to pinyin-pro's ǎi default.
7. **`yo`, `lo`.** Included as canonical 2-key marginal syllables (`yo`, `lo`); `luo` also maps to `lo` because the o key holds o/uo. No separate `luo` code.
8. **Rare/dialectal syllables.** Computable by rule, not in official inventory; optional, documented in §9.5.
9. **`ueng`.** Written `weng` only in standard pinyin; `weng→wg`; `ueng` is not a separate keyed final. `weng` is phonologically `ueng` (JSON `phonologicalFinal: ueng`).
10. **`o`/`uo`.** Both on key o; no ambiguity for encoding. `yo`/`wo`/`lo` written with o; `uo` after most initials.

---

## 13. Quick reference card

```
Initials (23): b p m f d t n l g k h j q x zh(v) ch(i) sh(u) r z c s y w
Finals (34 + er):
  q iu    w ei    e e     r uan/üan   t ue/üe   y un/ün   u u    i i
  o o/uo  p ie    a a     s ong/iong  d ai      f en      g eng  h ang
  j an    k uai/ing  l iang/uang  z ou  x ia/ua  c ao
  v ui/ü  b in    n iao   m ian
  er: special, no key, zero-initial only (儿/而/耳/二/尔/洱 → er)

Zero initial: a=aa o=oo e=ee | ai=ai ei=ei ao=ao ou=ou an=an en=en er=er | ang=ah eng=eg
y/w: y/w + orthographic remainder. 要 yc, 有 yz, 眼 yj, 样 yh, 用 ys, 也 ye,
     月 yt, 元 yr, 云 yy, 英 yk, 鱼 yu, 外 wd, 万 wj, 王 wh, 文 wf, 翁 wg,
     为 ww, 我 wo, 五 wu, 一 yi; 鸭 ya, 挖 wa, 哟 yo; 咯 lo.
ü: nü=nv, lü=lv, nüe=nt, lüe=lt; ju/qu/xu/yu (u key; canonical), jue=jt,
   que=qt, xue=xt, yue=yt, juan=jr, quan=qr, xuan=xr, yuan=yr, jun=jy,
   qun=qy, xun=xy, yun=yy.
Aliases (compat only): yv/jv/qv/xv; ad/ew/ac/oz/aj/ef.
```
