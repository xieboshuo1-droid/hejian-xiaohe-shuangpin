# 内容资产说明（content-notes）

本文件记录 `assets/js/content.js`（`window.XH_CONTENT`）的来源、筛选口径、读音校验、版权与已知取舍。

- 交付物：`assets/js/content.js`
- 生成脚本：`tools/content-build/build-content.mjs`
- 校验脚本：`tests/content-check.mjs`
- 环境：Node `v24.21.0`、`pinyin-pro 3.29.5`（仅用于构建校验，不打包进 `content.js`）
- 最近校验：2026-12-30（Asia/Shanghai）

---

## 1. 总览

| 字段 | 数量 / 内容 |
| --- | --- |
| `samples` | 4 篇：原创 2 篇 + 公有领域现代散文 1 篇 + 公有领域古文 1 篇；合计 **636** 汉字（每篇 100–220） |
| `singleChars` | **400** 个常用简体汉字（hanziDB 字频第 1–400 位，无重复、无标点，按字频降序） |
| `finalExamples` | **34** 个单键韵母，全部含声母、韵母恰为目标韵母（不含 er） |
| `initialExamples` | **23** 个声母 |
| `zeroInitialExamples` | **12** 个零声母，官方编码 a→aa、o→oo、e→ee，ang→ah、eng→eg，其余原拼两键 |
| `mnemonics` | 官方口诀原文（逐字未改）+ 逐句键位说明 |
| `keyTips` | 26 键各一行提示（可选字段；当前 `ui.js` 尚未消费，形状为 `{ a: '…', …, z: '…' }`） |

`content.js` 是经典浏览器脚本（IIFE，无模块、无网络、无 DOM 依赖，`file://` 可用），在 `window` 上暴露 `XH_CONTENT`；在 Node 中可用 `globalThis` 兜底。

---

## 2. 文章

### 2.1 清单

| id | 标题 | 类别 | 汉字数 | 段落 | 来源 |
| --- | --- | --- | ---: | ---: | --- |
| `sample-xiaohe-rhythm` | 两键之间的节奏 | 原创 | 204 | 3 | 本项目原创 |
| `sample-morning-crane` | 晨雾里的白鹤 | 原创 | 202 | 3 | 本项目原创 |
| `sample-shexi-luxun` | 社戏（节选） | 美文 | 121 | 3 | 鲁迅《社戏》（1922），公有领域 |
| `sample-zuiwengtingji-ouyangxiu` | 醉翁亭记（节选） | 古文 | 109 | 3 | 欧阳修《醉翁亭记》（1046），公有领域 |

合计 **636** 汉字；四篇均 100–220 字；每篇 3 段；无零宽字符、无 ASCII 字母/数字、无半角标点；除中文标点与换行外无其他字符。

### 2.2 原创两篇

**《两键之间的节奏》**（204 字，`sample-xiaohe-rhythm`）

- 主题：初学小鹤双拼的体感——从“一个音节只要两键”到“心里的拍子”。三段：相信两键 → 抄口诀、逐键找 → 节奏与速度。
- 为配合引擎对结构助词“地”的规则（AA 地 / ABAB 地 → de），第二段写作“按着键位一个一个地找”（而不是“一个键一个键地找”），`沙沙地`、`远远地` 亦同。
- 没有直接引用口诀原文（“闱、黛、莺、撇、滨”等字偏文学），只写“把口诀抄在纸上，念熟两句”；口诀原文完整放在 `mnemonics.official`。
- 用字全部在《通用规范汉字表》一级字表与 1988《现代汉语常用字表》内。

**《晨雾里的白鹤》**（202 字，`sample-morning-crane`）

- 主题：江边清晨的白雾、芦苇、白鹤、折扇般的翅膀、浅滩啄水，最后回到书桌与键盘（“键盘的声音很轻，像白鹤拍了两下翅膀”）。
- 用字全部在一级字表 / 1988 常用字表内；无生僻字。

两篇原创文字由本项目创作，按项目根目录的 MIT LICENSE 发布。

### 2.3 社戏（节选）——公有领域现代散文

- 作者：鲁迅（1881-09-25 — 1936-10-19）。
- 创作/发表：1922 年 10 月作，初刊《小说月报》第 13 卷第 12 号（1922 年 12 月），后收入《呐喊》（1923）。见中国作家网《重读〈社戏〉》与维基文库《社戏》条目。
- 版权状态：
  - **中国**：作者 1936 年逝世，著作权保护期（作者终生 + 50 年）于 1986-12-31 届满，1987-01-01 起进入公有领域（两岸四地及多数作者终生 + 50/70 年地区亦已届满）。
  - **美国**：作品发表于 1922 年（早于 1929 年），已进入公有领域（95 年保护期于 2018-01-01 届满；且不受 1929 年后发表作品规则影响）。
  - 结论：**中、美均属公有领域**，可安全收录。
- 选段：从“两岸的豆麦和河底的水草所发散出来的清香……”到“……但或者也许是渔火。”共 121 汉字。
- 文本依据：中国作家网重刊《社戏》（2021-09-07）、维基文库《社戏》、《部编版》通行教材文字。
  - 异文：部分重刊作“都远远**的**向船尾跑去了”，部编版教材与维基文库现代标点本作“都远远**地**向船尾跑去了”；本处采用“地”（现代规范写法，亦与教材一致）。原文“水气”（非“水汽”）、“扑面的吹来”、“发散”（fā sàn）、“似的”（shì de）等均保留原样。
  - 分段：原文为一段；按语义编辑性分为 3 段（月色水气 / 连山船行 / 赵庄渔火），**未改字词**。
- 读音核对：`似的`=shì de、`似乎`=sì hū、`以为`=wéi、`夹`=jiā、`散`=sàn、`都`=dōu、`还`=hái、`便`=biàn、`兽脊`=shòu jǐ 等均逐词检查；唯一与 `pinyin-pro` 默认读音不同的是结构助词 `地`（pinyin-pro 作 dì，规范应为 de），由引擎修正，本测试强制断言。

**为何不用《春》或《匆匆》？**

- 朱自清《春》（1933）在作者逝世 50 年后（1999）于中国进入公有领域，但维基文库注明：该作 1933 年发表，1996 年 URAA 恢复日时在原作地尚未进入公有领域，**在美国仍受版权保护至 2029-01-01**。为让“公有领域”结论不依赖辖区，选用中、美均已公版的《社戏》。
- 朱自清《匆匆》（1922）中、美均已公版，是合格备选（第三段 207 字、全为一级字），但其中结构助词“地”出现 3 次（`怎样地`、`悄悄地`、`伶伶俐俐地`）、第一段还有“罢”（原读 ba，pinyin-pro 易作 bà），且与古典选段合计会偏长；故本轮用《社戏》。
- 《春》第一、二段还含 `钻出来`（pinyin-pro 误作 zuàn）、`园子里`（zǐ）等需要引擎修正的读音，进一步降低了其性价比。

### 2.4 醉翁亭记（节选）——公有领域古文

- 作者：欧阳修（1007–1072）；庆历六年（1046）作于滁州；见《欧阳文忠公集》卷三九。作者逝世逾九百年，**全球公有领域**。
- 选段：从“山行六七里”到“得之心而寓之酒也”，共 109 汉字；三段（山行见亭 / 亭名由来 / 醉翁之意）。
- 文本依据：《部编版》九年级上册、中小学语文示范诵读库通行文字：
  - “渐闻水声潺潺，而泻出于两峰之间者，酿泉也。”
  - “作亭者谁？山之僧智仙也。”
  - 宋刻/《全宋文》系统作“山之僧曰智仙也”、开头作“琅耶”等，本处从现代教材通行本。
  - 分段为编辑性分段（原文一段）；未改字词。
- **为什么从句中“山行六七里”起选？** 开头“环滁皆山也。其西南诸峰，林壑尤美，望之蔚然而深秀者，琅琊也。”含“滁、壑、琊”等二级字；省略后，109 字中只有“潺、辄”两字在《通用规范汉字表》一级字表之外（均为二级字），且 `pinyin-pro` 对全段**零误读**（`行` xíng、`间` jiān、`转` zhuǎn、`少` shǎo、`号` hào、`乐` lè、`得` dé、`谁` shuí 等均正确）。“曰”为一级字，但不在 1988《现代汉语常用字表》中，作为已知例外记录。
- 读音逐词检查（17 条）：`山行` xíng、`潺潺` chán、`之间` jiān、`峰回路转` zhuǎn、`翼然` yì、`谁` shuí、`自谓` wèi、`与客` yǔ、`饮` yǐn、`饮少` shǎo、`辄` zhé、`自号` hào、`曰` yuē、`山水之乐` lè、`得之心` dé、`寓` yù、`在乎` hū。

**古文备选比较（均实际跑过 `pinyin-pro` 与逐字检查）**

| 篇目 / 选段 | 汉字数 | 主要问题 | 结论 |
| --- | ---: | --- | --- |
| 《陋室铭》 | 81 | 不足 100 字 | 不采用 |
| 《桃花源记》前 105/139 字 | 105 / 139 | 误读 `为`(wèi≠wéi)、`夹`(jiá≠jiā)、`舍`(shè≠shě)、`种`(zhǒng≠zhòng)；`俨、阡、髫` 非一级 | 不采用 |
| 《爱莲说》 | 119 | 误读 `蕃`(fān≠fán)；`蕃、濯、涟、亵、噫` 非一级 | 不采用 |
| 《得道多助》 | 162 | **0 个非一级字**，但误读 `夫`(fū≠fú)；`亲戚` 轻声 | 备选（若更看重零生僻字可换） |
| 《出师表》节选 | 120 | `有`(yǒu≠yòu)；`猥、夙` 非一级 | 备选 |
| 《五柳先生传》 | 125 | 误读 `好`(hǎo≠hào)、`曾`(céng≠zēng)；`辄、箪、晏` 非一级 | 不采用 |
| 《记承天寺夜游》/《答谢中书书》 | 85 / 68 | 不足 100 字；另有 `为`/`与`/`都` 误读 | 不采用 |
| 《醉翁亭记》“山行…”节选 | 109 | **0 误读**，仅 `潺、辄` 两个二级字 | **采用** |

> 结论：古文采用“零误读 + 最少生僻字”的《醉翁亭记》节选，而非常见开头；`pinyin-pro` 对古文（尤其《桃花源记》《爱莲说》）的语境读音并不可靠，未采用“声调误但键位码相同”的篇目，以免展示错误拼音。

---

## 3. `singleChars`（400 字）

- 来源：`hanziDB.csv`（Rudd Fawcett，MIT）中的字频排序；其 `frequency_rank` 依据 Jun Da（2004）Modern Chinese Character Frequency List。
- 取法：**字频第 1–400 位原样选取**（未做人工替换；前 400 位全部通过下述核对），按字频升序排列；无重复、无标点、无空格。
- 核对（`content-check.mjs`）：
  - 400/400 在《通用规范汉字表》**一级字表**（`general_standard_num` 1–3500）；
  - 400/400 在 1988《现代汉语常用字表》3500 字内；
  - 400/400 能被 `pinyin-pro` 解析为规范读音，并给出合法两键码；
  - 字频序号严格递增（1→400）。
- 多音字：共 126 个；单字库的读音取引擎（`XHPinyin.charToCode`）默认读音，本测试用 `pinyin-pro` 默认读音做基线。常见默认读音示例：
  `的 de`、`了 liǎo`（语境中多读 le）、`着 zhe`、`地 dì`、`得 dé`、`和 hé`、`为 wèi`、`只 zhī`（语境中多读 zhǐ）、`都 dōu`、`还 hái`、`长 cháng`、`行 xíng`、`重 zhòng`、`种 zhǒng`、`少 shǎo`、`好 hǎo`、`看 kàn`、`相 xiāng`、`处 chù`、`当 dāng`、`应 yìng`、`便 biàn`、`传 chuán`、`教 jiào`、`调 tiáo`、`转 zhuǎn`、`空 kōng`、`干 gān`、`分 fēn`、`中 zhōng`、`间 jiān`、`系 xì`、`发 fā`、`数 shù`、`觉 jué`、`更 gèng`、`过 guò`、`没 méi`、`什 shén`。
  这些都是规范读音；若引擎为 `了` 选了 `le` 等更常用的默认读音，同样合法。`content-check.mjs` 的引擎层接受**任意规范读音**，只要求“引擎读音 ∈ 规范读音集合”且“编码 = 该读音的规范两键码”，因此不会把合理的默认读音选择误判为错误。
- 零声母单字（6 个）：`而 ér`、`二 èr`、`儿 ér`、`尔 ěr`、`安 ān`、`爱 ài`；按零声母规则编码（er/er/er/er/an/ai）。
- 文章用字覆盖率（信息性）：四篇文章共 309 个不重复汉字，其中 149 个出现在 `singleChars` 中。`singleChars` 是独立的高频字库，不刻意等同于文章用字。
- 版权/许可注意：hanziDB 代码与数据为 **MIT**；字频排序来自 Jun Da 的字频表，该作者声明字频表“供研究与教学使用，商业使用需事先书面许可”。本项目是教学/个人练习用途并署名；**若将来商用，应重新以许可宽松的字频来源排序，或取得 Jun Da 书面许可**。

---

## 4. `finalExamples`（34 个单键韵母）

规则：每个例字必须**有真实声母**（非零声母），且其**韵母恰为目标韵母**；例字拼音、`pinyin-pro` 读音、`pinyin-pro` 韵母字段、书写形式韵母、键位码五者一致；例字全部为一级字 / 1988 常用字。`er` 不在 `finalExamples` 中（只属于零声母）。

| 韵母 | 例字 | 拼音 | 声母 | 书写韵母 | 韵母键 | 例字全码 |
| --- | --- | --- | --- | --- | --- | --- |
| a | 妈 | mā | m | a | A | `ma` |
| o | 波 | bō | b | o | O | `bo` |
| e | 哥 | gē | g | e | E | `ge` |
| i | 米 | mǐ | m | i | I | `mi` |
| u | 路 | lù | l | u | U | `lu` |
| ü | 女 | nǚ | n | ü | V | `nv` |
| ai | 海 | hǎi | h | ai | D | `hd` |
| ei | 飞 | fēi | f | ei | W | `fw` |
| ui | 贵 | guì | g | ui | V | `gv` |
| ao | 草 | cǎo | c | ao | C | `cc` |
| ou | 走 | zǒu | z | ou | Z | `zz` |
| iu | 流 | liú | l | iu | Q | `lq` |
| ie | 写 | xiě | x | ie | P | `xp` |
| üe | 学 | xué | x | üe | T | `xt` |
| an | 看 | kàn | k | an | J | `kj` |
| en | 人 | rén | r | en | F | `rf` |
| in | 心 | xīn | x | in | B | `xb` |
| un | 春 | chūn | ch | un | Y | `iy` |
| ün | 军 | jūn | j | ün | Y | `jy` |
| ang | 忙 | máng | m | ang | H | `mh` |
| eng | 风 | fēng | f | eng | G | `fg` |
| ing | 星 | xīng | x | ing | K | `xk` |
| ong | 红 | hóng | h | ong | S | `hs` |
| ia | 家 | jiā | j | ia | X | `jx` |
| iao | 小 | xiǎo | x | iao | N | `xn` |
| ian | 天 | tiān | t | ian | M | `tm` |
| iang | 想 | xiǎng | x | iang | L | `xl` |
| iong | 熊 | xióng | x | iong | S | `xs` |
| ua | 花 | huā | h | ua | X | `hx` |
| uo | 火 | huǒ | h | uo | O | `ho` |
| uai | 快 | kuài | k | uai | K | `kk` |
| uan | 关 | guān | g | uan | R | `gr` |
| uang | 床 | chuáng | ch | uang | L | `il` |
| üan | 全 | quán | q | üan | R | `qr` |

重点核对项：`ui=贵 guì`、`uai=快 kuài`、`uang=床 chuáng`、`üe=学 xué`、`ün=军 jūn`、`üan=全 quán`、`ü=女 nǚ`、`iu=流 liú`、`iao=小 xiǎo`、`iong=熊 xióng` 全部通过。`ü` 例字选 `女 nǚ`（n+ü→`nv`），不使用 `鱼 yú`（见 §7 的 ü 规则）。

---

## 5. `initialExamples`（23 个声母）

规则：例字拼音以该声母开头；`pinyin-pro` 声母字段与之一致；`zh/ch/sh` 对应 V/I/U；`y`、`w` 作声母。例字全部为一级字 / 1988 常用字。

| 声母 | 键 | 例字 | 拼音 | 例字全码 |
| --- | --- | --- | --- | --- |
| b | B | 爸 | bà | `ba` |
| p | P | 跑 | pǎo | `pc` |
| m | M | 猫 | māo | `mc` |
| f | F | 飞 | fēi | `fw` |
| d | D | 大 | dà | `da` |
| t | T | 天 | tiān | `tm` |
| n | N | 你 | nǐ | `ni` |
| l | L | 来 | lái | `ld` |
| g | G | 哥 | gē | `ge` |
| k | K | 看 | kàn | `kj` |
| h | H | 好 | hǎo | `hc` |
| j | J | 家 | jiā | `jx` |
| q | Q | 去 | qù | `qu` |
| x | X | 小 | xiǎo | `xn` |
| zh | V | 中 | zhōng | `vs` |
| ch | I | 吃 | chī | `ii` |
| sh | U | 书 | shū | `uu` |
| r | R | 人 | rén | `rf` |
| z | Z | 走 | zǒu | `zz` |
| c | C | 草 | cǎo | `cc` |
| s | S | 三 | sān | `sj` |
| y | Y | 也 | yě | `ye` |
| w | W | 我 | wǒ | `wo` |

说明：`q` 例字“去 qù”的规范全码是 `qu`（不是 `qv`）；`y` 用“也 yě”（避免“一”的变调/多音歧义），`w` 用“我 wǒ”。声母专项只考首键，例字读音仍按上表完整展示。

---

## 6. `zeroInitialExamples`（12 个零声母）

| 零声母 | 编码 | 例字 | 显示读音 | 说明 |
| --- | --- | --- | --- | --- |
| a | `aa` | 啊 | ā | 叹词；另读 á/ǎ/à/a |
| ai | `ai` | 爱 | ài | 一级常用字 |
| an | `an` | 安 | ān | 一级常用字 |
| ang | `ah` | 昂 | áng | 一级常用字 |
| ao | `ao` | 奥 | ào | 一级常用字 |
| e | `ee` | 鹅 | é | 一级常用字；取单读 é 的具体名词“鹅” |
| ei | `ei` | 诶 | ēi | 叹词；另读 éi/ěi/èi/xī；见下 |
| en | `en` | 恩 | ēn | 一级常用字 |
| eng | `eg` | 鞥 | ēng | 非常用字；见下 |
| er | `er` | 而 | ér | 一级常用字；`er` 不入 `finalExamples` |
| o | `oo` | 哦 | ó | 叹词；另读 ò/é（及轻声 o） |
| ou | `ou` | 欧 | ōu | 一级常用字 |

编排按零声母音节字母序（a、ai、an、ang、ao、e、ei、en、eng、er、o、ou），与 `scheme.js` 的兜底顺序一致。

**编码规则**（官方 / 看云 / 引擎一致）：`a→aa`、`o→oo`、`e→ee`；`ai/ei/ao/ou/an/en/er` 保持原拼两键；`ang→ah`、`eng→eg`。测试用独立实现的 `officialZeroCode()` 逐条按规则重算，而不是只对表。Rime `double_pinyin_flypy` 会把 `ai` 等派生为 `ad/ew/ac/oz/aj/ef` 作为兼容别名；本内容与引擎采用官方看云/10.9c 码表（`ai/ei/ao/ou/an/en`），不接受别名作为答案。

**两个必须说明的取舍**

1. **`ei` 用“诶”（ēi）**：`ei` 音节没有常用非叹词字，通行写法是叹词“诶”（《汉典》《搜狗汉语》列 ēi/éi/ěi/èi/xī 五读；`pinyin-pro` 读 ēi）。需要说明：**“诶”不在《通用规范汉字表》中**（规范字形为“欸”，二级字表序号 5026；《现代汉语词典》第 7 版亦以“欸”为正条）。但“诶”在 GB2312 与日常输入中通行，且是主流双拼教学/键位表的常用示例，故沿用任务建议的“诶”，取 ēi，并在此注明；若项目更看重规范字形，可换成“欸”（同为 ēi，键位码不变）。
2. **`eng` 用“鞥”（ēng）**：`eng` 音节没有常用字。“嗯”虽常用，但规范读音是 ńg/ňg/ǹg（`pinyin-pro` 作 ǹg），不是 ēng，放进 `eng` 槽会教错音节；“鞥”读 ēng（《汉典》《说文》：马缰绳），是唯一标准的 `eng` 字。**“鞥”同样不在《通用规范汉字表》与 1988《现代汉语常用字表》中**，属非常用字，故按“无常用字时取最标准字并注明”的原则选用。引擎与 `pinyin-pro` 均能正确读 ēng。
3. 其余 10 字均为一级 / 1988 常用字。`哦` 显示取 `ó`（疑问/惊奇），`pinyin-pro` 默认 `ò`；`啊` 显示取 `ā`，`pinyin-pro` 默认中性 `a`——均为规范读音；界面用 `tone` 字段展示，键位/编码不受影响；测试接受这两种读音集合中的任意一种。

---

## 7. ü 的规范码（映射复核结论）

本轮映射复核确认（与 `tools/pinyin-build/src/mapping.js`、官方 10.9c 码表、Rime flypy 一致；`docs/xiaohe-spec.md` 由映射研究同侪维护，若其结论与此不同以官方码表为准）：

- **n/l 后的 ü 写作 v，键位 V**：女 nǚ → `nv`、绿 lǜ → `lv`、略 lüè → `lt`。
- **j/q/x/y 后的 ü 按拼音写作 u，第二键是 U**：居 jū → `ju`、去 qù → `qu`、虚 xū → `xu`、鱼 yú → `yu`；`jv/qv/xv/yv` 只是部分输入法的兼容别名，**不是**官方规范码。
- üe / ün / üan 照常落在 T / Y / R：学 xué → `xt`、月 yuè → `yt`、军 jūn → `jy`、全 quán → `qr`、云 yún → `yy`、元 yuán → `yr`。

证据：

- 小鹤音形 10.9c 官方单字码表（本仓 `tools/mapping-check/research/xhup-lookup-flypy_chars.dict.yaml` / `official-10.9c-primary.dict.yaml`）：`去 qu`、`鱼 yu`、`居 ju`、`虚 xu`、`女 nv`、`绿 lv`、`学 xt`、`月 yt`、`军 jy`、`全 qr`、`云 yy`。
- Rime `double_pinyin_flypy.schema.yaml`：`derive/^([jqxy])u$/$1v/` 只派生兼容拼写；`preedit_format` 中 `xform/([jqxy])v/$1u/` 把 `jv/qv/xv/yv` 显示回 `ju/qu/xu/yu`，`xform/([nl])v/$1ü/` 把 `nv/lv` 显示为 `nü/lü`；主拼写 `ju/qu/xu/yu` 的第二键就是 U。
- `tools/pinyin-build/src/mapping.js` 已按此实现，并注明“jv/qv/xv/yv 仅作兼容别名”。

对内容的影响与处理：

- `finalExamples.ü` 仍为 `女 nǚ` → `nv`（正确，无需改）；`üe=学 xué`→`xt`、`ün=军 jūn`→`jy`、`üan=全 quán`→`qr` 不受影响（键位 T/Y/R 本就不变）。
- `initialExamples.q` 仍为“去 qù”（声母专项只看首键 Q），但文档与本说明里的全码写 `qu`。
- `mnemonics.note` 与 `keyTips` 已按上述口径改写：
  - 口诀仍逐字保留“鱼(v→ü 的键位)”（V 键是 ü 的键位，鱼提示该键位），同时在说明中明确“鱼 yú→yu、去 qù→qu、居 jū→ju、虚 xū→xu；部分输入法兼容 yv/qv/xv/jv，本练习以官方码表为准”。
  - `keyTips.v`：“声母 zh（追）；韵母 ui / ü（女→nv）；j/q/x/y 后写 u”。
  - `keyTips.u`：“声母 sh（梳）；韵母 u（鱼 yu、去 qu 的第二键）”；`j/q/x/y` 的提示也各补一句“居 ju / 去 qu / 虚 xu / 鱼 yu 的 ü 写 u”。
- `content-check.mjs` 新增 **4b 节**：逐条断言 女 nv、绿 lv、略 lt、居 ju、去 qu、虚 xu、鱼 yu、雨 yu、学 xt、月 yt、军 jy、全 qr、云 yy、元 yr、远 yr、选 xr、圈 qr、转 vr、传 ir、春 iy 的规范码；引擎层也断言 去/鱼/居/虚/女/学/军/全 等。

---

## 8. 口诀与 `keyTips`

- `mnemonics.official` 逐字为官方口诀：
  `秋闱软月云梳翅，松拥黛粉更航安。快莺两望奏夏蛙，撇草追鱼滨鸟眠。`
  （来源：小鹤官方帮助「1.1 双拼」记忆口诀①，本仓快照 `tools/mapping-check/research/flypy_help/1.shuangpin.html`；与 10.9c 码表、Rime flypy 逐字核对。）
- `mnemonics.note` 逐句对照 28 个口诀字的键位与声母/韵母，并说明：
  - 同键韵母：软=uan/üan，松=ong、拥=iong，快=uai、莺=ing，两=iang、望=uang，夏=ia、蛙=ua，追=ui、鱼=ü 的键位；
  - a、e、i、o、u 与键同名（o 兼管 uo）；
  - V 键的 ü 规则（见 §7）；
  - 声母：b p m f d t n l g k h j q x r z c s 各归本键，zh/ch/sh→V/I/U，y/w 作声母；
  - 零声母编码规则。
- `keyTips`（26 行，每行一句）：键 → 声母 / 韵母 / 提示字 / 零声母码。完整表：

| 键 | 提示 |
| --- | --- |
| A | 韵母 a；零声母 a 打 aa |
| B | 声母 b；韵母 in（滨） |
| C | 声母 c；韵母 ao（草） |
| D | 声母 d；韵母 ai（黛） |
| E | 韵母 e；零声母 e 打 ee |
| F | 声母 f；韵母 en（粉） |
| G | 声母 g；韵母 eng（更）；零声母 eng 打 eg |
| H | 声母 h；韵母 ang（航）；零声母 ang 打 ah |
| I | 声母 ch（翅）；韵母 i |
| J | 声母 j；韵母 an（安）；居 ju 的 ü 写 u |
| K | 声母 k；韵母 uai（快）/ ing（莺） |
| L | 声母 l；韵母 iang（两）/ uang（望） |
| M | 声母 m；韵母 ian（眠） |
| N | 声母 n；韵母 iao（鸟） |
| O | 韵母 o / uo；零声母 o 打 oo |
| P | 声母 p；韵母 ie（撇） |
| Q | 声母 q；韵母 iu（秋）；去 qu 的 ü 写 u |
| R | 声母 r；韵母 uan / üan（软） |
| S | 声母 s；韵母 ong（松）/ iong（拥） |
| T | 声母 t；韵母 üe（月） |
| U | 声母 sh（梳）；韵母 u（鱼 yu、去 qu 的第二键） |
| V | 声母 zh（追）；韵母 ui / ü（女→nv）；j/q/x/y 后写 u |
| W | 声母 w；韵母 ei（闱） |
| X | 声母 x；韵母 ia（夏）/ ua（蛙）；虚 xu 的 ü 写 u |
| Y | 声母 y；韵母 un / ün（云）；鱼 yu 的 ü 写 u |
| Z | 声母 z；韵母 ou（奏） |

`keyTips` 为可选字段；当前 `ui.js` / `app.js` 未读取它（键位详情与例字来自 `scheme.js` + `finalExamples` / `initialExamples`）。若后续界面要展示，取 `XH_CONTENT.keyTips[key]` 即可（每键一行字符串）。

---

## 9. 校验

### 9.1 运行方式

```powershell
# Node / pnpm（本机路径）
$node = 'node'

# 1) 重新生成 400 字表（可选；仓库已含 singlechars-400.json 与 sources）
& $node tools/content-build/build-singlechars.mjs
# 2) 重新生成 assets/js/content.js
& $node tools/content-build/build-content.mjs
# 3) 校验（pinyin-pro 层始终运行；若 assets/js/pinyin-engine.js 存在则同时跑引擎层）
& $node tests/content-check.mjs
```

依赖：`pinyin-pro@3.29.5` 安装在 `tools/content-build/node_modules`（`package.json` / `pnpm-lock.yaml` 已记录）。`content.js` 本身不依赖任何库。

### 9.2 校验覆盖

`tests/content-check.mjs` 分 10 节：

1. `XH_CONTENT` 顶层形状（7 个字段，精确键集）。
2. 文章：3–4 篇、每篇 100–220 字、合计 500–700 字；2–4 段；无空段/首尾空白/CR/零宽/控制字符；仅汉字 + 中文标点 + 换行；无 ASCII 字母数字；非原创标题标“（节选）”；用字在一级字表 / 1988 表（记录 `潺、辄`、`曰` 例外）；逐字可由 `pinyin-pro` 解析为两键码；**62 条逐词读音检查**（逐篇列于下方）。
3. `finalExamples`：34 键、顺序、无 er；每项 `{char,pinyin}`；拼音恰一个调号；有真实声母；书写韵母 → 目标键；`pinyin-pro` 读音/声母/韵母字段一致；规范码；一级/1988 常用字。
4. `initialExamples`：23 键、顺序；拼音以该声母开头；`pinyin-pro` 声母一致；规范码；常用字。
4b. **ü 规范码**：20 组 `女/绿/略/居/去/虚/鱼/雨/学/月/军/全/云/元/远/选/圈/转/传/春` 的读音与规范码；`qù→qu`、`yú→yu`、`jū→ju`、`xū→xu`；`finalExamples.ü` 必须是 `女 nǚ`（nv）。
5. `zeroInitialExamples`：12 项、顺序、键集；编码按规则独立重算（`officialZeroCode`）；声调剥离后等于 `pinyin`；调号恰一个；读音在规范读音集合内；`pinyin-pro` 无调读音一致；常用字（`诶、鞥` 记录例外）；`(initial='', final=pinyin)` 的零声母分解。
6. `mnemonics`：官方文本逐字相等；note 覆盖 34 韵母 + 23 声母；28 个口诀字 → 键提示逐一核对（`鱼→v` 按“ü 键位”说明）；ü 规则/别名说明存在。
7. `keyTips`：恰为 a–z；每条单行、≤40 字符；每键的韵母/声母全部出现；零声母码（aa/ee/oo/ah/eg）出现；v/u 的 ü 说明。
8. `singleChars`：350–500；唯一；单汉字；无空白；全部有规范读音与两键码；一级字表 & 1988 表；hanziDB 字频严格递增且在 1–400；报告零声母单字与文章覆盖率。
9. 与 `scheme.js` 交叉核对：`FINAL_TO_KEY`、`INITIAL_TO_KEY`、`ALL_FINALS`、`ALL_INITIALS`、零声母码集合一致（若 `scheme.js` 存在）。
10. `pinyin-engine.js` 交叉核对（存在时）：见 §9.4。

**62 条逐词读音检查（pinyin-pro 在上下文中的实际读音）**

- 《两键之间的节奏》12 条：`地(de)`、`着(zhe)`、`只(zhǐ)`、`便(biàn)`、`大(dà)`、`把(bǎ)`、`渐(jiàn)`、`孩子(zi)`、`练了(le)`、`拍子(zi)`、`更(gèng)`、`落(luò)`。
- 《晨雾里的白鹤》16 条：`还(hái)`、`被(bèi)`、`地(de)`、`着(zhe)`×2、`传(chuán)`、`只(zhī)`、`折(zhé)`、`扇(shàn)`、`圈(quān)`、`啄(zhuó)`、`佛(fú)`、`藏(cáng)`、`鱼(yú)`、`散(sàn)`、`转(zhuǎn)`。
- 《社戏（节选）》17 条：`和(hé)`、`散(sàn)`、`夹(jiā)`、`便(biàn)`、`似(shì)`、`脊(jǐ)`、`都(dōu)`、`地(de)`、`去(qù)`、`为(wéi)`、`还(hái)`、`了(le)`、`渐(jiàn)`、`似(sì)`、`了(le)`、`还(hái)`、`便(biàn)`。
- 《醉翁亭记（节选）》17 条：`行(xíng)`、`潺(chán)`、`间(jiān)`、`转(zhuǎn)`、`翼(yì)`、`谁(shuí)`、`谓(wèi)`、`与(yǔ)`、`饮(yǐn)`、`少(shǎo)`、`辄(zhé)`、`号(hào)`、`曰(yuē)`、`乐(lè)`、`得(dé)`、`寓(yù)`、`乎(hū)`。

### 9.3 结果（pinyin-pro 层）

2026-12-30 运行：

```
checks passed: 187, failed: 0, warnings: 1
WARN assets/js/pinyin-engine.js not present yet — engine cross-check skipped (pinyin-pro checks above still ran)
CONTENT CHECK: PASS
```

即：形状、4 篇文章、34 韵母、23 声母、12 零声母、400 单字、口诀/键提示、`scheme.js` 交叉核对全部通过。唯一 warning 是当次运行时引擎尚未生成；该历史快照之后已在 §9.4 重跑，最终为 212 passed / 0 failed / 0 warnings。

**`pinyin-pro` 的唯一系统性偏差**：结构助词 `地`。文章中共 3 处（`一个一个地找`、`沙沙地响`、`远远地`），`pinyin-pro` 均读 `dì`，规范应为 `de`。这不是内容错误（引擎 `tools/pinyin-build/src/corrections.js` 已按 AA 地 / ABAB 地规则改写为 de；本测试接受 pinyin-pro 的 `dì` 但强制要求引擎输出 `de`）。除这 3 个“地”外，其余 633 个汉字的 `pinyin-pro` 上下文读音与预期一致（由 62 条逐词检查 + 全量 pinyin-pro 读取覆盖）。

### 9.4 引擎层（`assets/js/pinyin-engine.js`，已重跑并通过）

> **最终状态（2026-12-30，引擎交付后重跑）**：`node tests/content-check.mjs` → **212 passed, 0 failed, 0 warnings**。引擎层（第 10 节）全部启用并通过：34 韵母例字、23 声母例字、12 零声母例字、400 单字、4 篇文章 636/636 汉字均为单元且读音 / 编码一致；3 处结构助词“地”均为 `de`。引擎 bundle 483,565 bytes，SHA-256 `c14fba8ba716200cd1e3020b46c0829d45e9d3b37f8b913b7fc2da7d1f1e90f7`。§9.3 的 187 passed / 1 warning 是引擎尚未生成时的 pinyin-pro 层历史记录，保留作过程记录；不再是当前状态。引擎 / 向量 / 浏览器端到端结果见 `docs/pinyin-engine.md`、`docs/qa-report.md`。

引擎层将检查（已实现于测试）：

- 规范 ü 码：`女→nv`、`绿→lv`、`居→ju`、`去→qu`、`虚→xu`、`鱼→yu`、`学→xt`、`月→yt`、`军→jy`、`全→qr`、`云→yy`、`元→yr`。
- 34 个 `finalExamples`：`charToCode` 的 `code`、`pinyin`、`initial` 与期望一致（`code` 用规范书写韵母映射）。
- 23 个 `initialExamples`：`initial`、`pinyin`、规范 `code` 一致。
- 12 个 `zeroInitialExamples`：`code` 官方码、`zeroInitial === true`、无调读音一致（显示调号与引擎默认调号不同者记录）。
- 400 个 `singleChars`：每个 `charToCode` 的读音是规范读音之一，且 `code` 等于该读音的规范码；若引擎为多音字选了与 `pinyin-pro` 不同的规范默认读音（如 `了 le` vs `liǎo`），记录但不判错。
- 4 篇文章：`analyze(text)` 的 `units` 数 = 汉字数；无汉字被跳过；每个 unit 的 `code` 与 `pinyin` 与期望一致（期望 = `pinyin-pro` 上下文读音，`地` 一律 `de`）；每篇所有 `地` 的引擎读音为 `de`。

### 9.5 已知限制与注意事项

1. **`pinyin-pro` 古汉语多音字不可靠**：`为/夹/舍/种/夫/蕃/有/好/曾` 等会被误读；这是未采用《桃花源记》《爱莲说》《得道多助》《出师表》等篇目的原因。选用的《醉翁亭记》109 字节选经逐词核对为 **0 误读**。
2. **“地”依赖引擎修正**：若引擎未加载/未修正，文章中的 3 处 `地` 会显示 `dì`、码为 `di`（错误）；测试会失败。内容已尽量选用引擎通用规则可覆盖的 AA/ABAB 结构（`沙沙地`、`远远地`、`一个一个地`）。
3. **一、不的变调**：`pinyin-pro` 在语境中输出 `yí` / `bú`（如“一个”“不是”）；本测试以 `pinyin-pro` 输出为期望；若引擎保留原调 `yī` / `bù`，仅为展示差异，不影响键位码；届时可在测试 allowlist 中说明或统一口径。
4. **轻声**：`孩子`（hái zi）、`拍子`（pāi zi）按轻声输出；文章未使用“地方/眼睛”等易产生全调/轻声歧义的词（已改写）。`哦/啊` 的显示调号与 `pinyin-pro` 默认不同（见 §6），均为规范读音。
5. **单字多音字**：`singleChars` 含 126 个多音字；单字练习显示的是引擎默认读音（如 `了 liǎo`、`只 zhī`、`为 wèi`、`应 yìng`），都是规范读音；若希望单字练习显示更常用读音（如 `了 le`），属于引擎 `charToCode` 默认读音策略，测试已兼容“任意规范读音 + 正确码”。
6. **`诶`、`鞥`** 不在《通用规范汉字表》/1988 常用字表；为 `ei`、`eng` 两个零声母槽位的最标准/最通行选择，已在 §6 说明替代与理由。
7. **版本/异文**：`社戏` 的“地/的”异文、`醉翁亭记` 的教材本与宋刻本异文、文章编辑性分段，均见 §2；正文未改字词。
8. **字频表许可**：Jun Da 字频表非商用免费；商用需另行处理（见 §3）。
9. **未做音频/声调教学**：内容只保证拼音与键位码正确；不涉及读音示范。

---

## 10. 来源与许可

| 资产 | 来源 | 许可 / 版权状态 |
| --- | --- | --- |
| 原创两篇 | 本项目创作 | 随项目发布（项目根目录 LICENSE 为准） |
| 鲁迅《社戏》 | 鲁迅（1936 年逝世）；1922 年 10 月作，初刊《小说月报》13 卷 12 号（1922-12），收入《呐喊》（1923）。核对：[中国作家网重刊](https://www.chinawriter.com.cn/n1/2021/0907/c440988-32220194.html)、[维基文库《社戏》](https://zh.wikisource.org/wiki/%E7%A4%BE%E6%88%B2)、[中国作家网《重读〈社戏〉》](http://www.chinawriter.com.cn/n1/2026/1229/c419384-40859816.html) | 中国：作者终生 + 50 年，1987-01-01 起公有领域；美国：1922 年发表，已公有领域 |
| 欧阳修《醉翁亭记》 | 欧阳修（1007–1072）；《欧阳文忠公集》卷三九。核对：[中小学语文示范诵读库·醉翁亭记](http://mp.weixin.qq.com/s?__biz=Mzg4NjA4MDMzMw==&mid=2247503058&idx=2&sn=d033255a5c6a226f0127bb31e6b68551)、[史语所藏北宋《醉翁亭记》释文](http://ihparchive.ihp.sinica.edu.tw/ihpkmc/ihpkm_op)（异文参考） | 古代作品，全球公有领域 |
| 小鹤双拼官方口诀 | 小鹤官方帮助「1.1 双拼」记忆口诀①；快照 `tools/mapping-check/research/flypy_help/1.shuangpin.html`；[看云·小鹤音形](https://www.kancloud.cn/yphy/xhyx/2092632) | 口诀用于教学示例；引用原文并注明出处 |
| 映射规则 | 小鹤音形 10.9c 官方单字码表（`tools/mapping-check/research/official-10.9c-*.dict.yaml`、`xhup-lookup-flypy_chars.dict.yaml`）；[Rime double_pinyin_flypy.schema.yaml](https://github.com/rime/rime-double-pinyin/blob/master/double_pinyin_flypy.schema.yaml)（快照 `tools/content-build/sources/double_pinyin_flypy.schema.yaml`） | 规则/事实性内容；注明来源 |
| `singleChars` 字频 | [hanziDB.csv](https://github.com/ruddfawcett/hanziDB.csv)（Rudd Fawcett，MIT；LICENSE 见 `tools/content-build/sources/hanziDB.LICENSE`）；字频来自 [Jun Da: Modern Chinese Character Frequency List](https://lingua.mtsu.edu/chinese-computing/statistics/char/list.php?Which=MO)，[版权声明](https://lingua.mtsu.edu/Chinese-computing/copyright.html) | MIT（hanziDB）；Jun Da 字频表：研究/教学免费，商用需书面许可 |
| 常用字表核对 | 《通用规范汉字表》（2013，[gov.cn PDF](http://www.gov.cn/gzdt/att/att/site1/20130819/tygfhzb.pdf)）；1988《现代汉语常用字表》（3500 字快照 `tools/content-build/sources/common3500.txt`，取自 [wy-luke/All-Chinese-Character-Set](https://github.com/wy-luke/All-Chinese-Character-Set)） | 官方标准，作核对基准 |
| 校验库 | [pinyin-pro](https://github.com/zh-lx/pinyin-pro) 3.29.5 | MIT；仅校验用，不随 `content.js` 分发 |
| 字典核对（零声母） | [汉典·鞥](https://zdic.net/hans/%E9%9E%A5)（ēng，马缰绳）；[汉典·哦](https://zdic.net/hans/%E5%93%A6)（ó/ò/é）；[汉典·诶](https://zdic.net/hans/%E8%AF%B6)（ēi/éi/ěi/èi/xī）；[搜狗汉语·诶](https://hanyu.sogou.com/result?query=%E8%AA%92)；通用规范未收“诶”，规范字形“欸”为二级字表序号 5026（见 [汉典·欸](https://www.ihandian.com/zidian/zi-6b38.html) 及 [Rime-ice 讨论](https://github.com/iDvel/rime-ice/issues/359)）；“鞥”未收于《通用规范汉字表》（见 [汉典·鞥](https://zdic.net/hans/%E9%9E%A5) 及 [相关考证](http://mp.weixin.qq.com/s?__biz=MzcwNTE4NzM5OA==&mid=2247484227&idx=1&sn=c6d21c581066fdb07d7deed229a7b004)） | 仅作读音/规范核对引用 |
| `社戏` 不用《春》的依据 | [维基文库《春》](https://zh.wikisource.org/zh-hans/%E6%98%A5_%28%E6%9C%B1%E8%87%AA%E6%B8%85%29)：1933 年发表，美国版权至 2029-01-01；[维基文库《匆匆》](https://zh.wikisource.org/wiki/%E5%8C%86%E5%8C%86)：1922 年发表，公有领域 | 仅作选篇依据引用 |

---

## 11. 文件清单

```
assets/js/content.js                 交付物（window.XH_CONTENT）
docs/content-notes.md                本说明
tests/content-check.mjs              内容校验（pinyin-pro + 可选引擎）
tools/content-build/
  package.json / pnpm-lock.yaml     pinyin-pro 依赖（仅校验/构建）
  build-singlechars.mjs             生成 singlechars-400.json（hanziDB → 400 字）
  build-content.mjs                 生成 assets/js/content.js（文章/例字/口诀/提示 + 400 字）
  singlechars-400.json              构建中间产物（400 字，按字频）
  sources/hanzi_db.csv              hanziDB（MIT）字频/规范字表编号
  sources/hanziDB.LICENSE            hanziDB MIT 许可
  sources/hanziDB.README.md         hanziDB 说明
  sources/common3500.txt            1988《现代汉语常用字表》3500 字（核对用）
  sources/double_pinyin_flypy.schema.yaml  Rime flypy schema 快照（ü 规则证据）
```

未修改 `assets/js/pinyin-engine.js` 或任何应用文件；`app.js` / `ui.js` / `scheme.js` / `store.js` 仅读取 `window.XH_CONTENT`。

---

## 12. 变更记录

- 2026-12-30：初版内容交付；4 篇文章（204/202/121/109，合计 636 字）、400 单字、34 韵母例字、23 声母例字、12 零声母、官方口诀 + 键提示。
- 2026-12-30：根据映射复核（官方 10.9c 码表 + Rime flypy）修正 ü 口径：`j/q/x/y + ü` 的规范码为 `ju/qu/xu/yu`（U 键），`nv/lv` 仅用于 n/l；更新 `mnemonics.note` 与 `keyTips`（V/U/J/Q/X/Y），保留口诀原文；`finalExamples.ü` 仍为 `女 nǚ→nv`。测试新增 4b 节与引擎层 ü 断言。
- 2026-12-30：为配合引擎通用 `地` 规则，将《两键之间的节奏》中“一个键一个键地找”改为“按着键位一个一个地找”（ABAB 地），文章 202→204 字，总 636 字；同步更新语境读音检查。
- 2026-12-30：文章用词规避易混轻声/异读（“眼睛”→“视线”、“该落的地方”→“轻轻落在纸上”）；全部 636 字除结构助词 `地` 外与 `pinyin-pro` 上下文读音一致。
