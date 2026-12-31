/* 鹤键 · 记忆卡 — 键位卡组、句子库、错题权重、复习调度与本地存档（无依赖，file:// 可用） */
(function () {
  'use strict';

  const PREVIEW_MS = 3000;
  const SENTENCE_EVERY = 6;
  const REVIEW_GAP = 2;          // 连续 2 张非复习卡后，下一张优先安排复习
  const REVIEW_RATE = 0.35;      // 其他情况下随机复习的概率
  const TARGET_BIAS = 0.65;      // 选新卡时优先当前目标句所缺键位的概率
  const RECENT_CARD_WINDOW = 3;  // 最近 3 张记忆卡不重复
  const RECENT_SENTENCE_WINDOW = 4; // 最近 4 句不重复（避免句子来回重复）
  const RETRY_FEEDBACK_MS = 3000;   // 答错后先看正确答案 3 秒，再回到同一张卡重打（不直接跳下一张）
  const ARCHIVE_VERSION = 2;     // v2：键位 ↔ 韵母；兼容合并旧的 34 张韵母卡记录
  /* 输入韵母时接受常见替代写法（ü 可打 v / u）。 */
  const SPELLING_FORMS = {
    'ü': ['ü', 'v', 'u'],
    'üe': ['üe', 've', 'ue'],
    'ün': ['ün', 'vn', 'un'],
    'üan': ['üan', 'van', 'uan']
  };

  /*
   * 记忆卡句子库：只用 34 个韵母卡组里的字，不用零声母/儿化，避免把句子变成另一套规则。
   * 句子有长有短，覆盖全部 34 个韵母；出句时会避开最近 4 句，并优先没怎么用过的。
   */
  const SENTENCE_BANK = [
    { id: 'm-morning-harbor', text: '清晨的港口很清静。' },
    { id: 'm-boat-leave', text: '船慢慢离开码头，海风很轻。' },
    { id: 'm-lighthouse', text: '灯塔的光穿过夜雾，照着归来的船。' },
    { id: 'm-town-bell', text: '小镇的钟声敲过三下，街角的面馆刚开门。' },
    { id: 'm-old-letter', text: '她把旧信纸折好，放进抽屉最深处。' },
    { id: 'm-mountain-pines', text: '山路上落着松针，脚步声惊起几只麻雀。' },
    { id: 'm-afternoon-book', text: '午后阳光落在书页上，字迹显得很暖。' },
    { id: 'm-after-rain', text: '雨停以后，屋檐还在滴水，石板路亮了起来。' },
    { id: 'm-grandpa-chair', text: '爷爷在院子里修理木椅，锯末落了一地。' },
    { id: 'm-autumn-rice', text: '秋风吹过稻田，沉甸甸的谷穗压弯了枝条。' },
    { id: 'm-winter-fire', text: '冬夜的炉火噼啪作响，窗玻璃蒙上一层白雾。' },
    { id: 'm-kids-kite', text: '孩子们沿着河堤奔跑，风筝越飞越高。' },
    { id: 'm-train-tunnel', text: '列车穿过隧道，窗外的灯火忽然近了。' },
    { id: 'm-market', text: '菜市场里人声鼎沸，摊主把青菜码得整整齐齐。' },
    { id: 'm-tea', text: '他端起茶杯吹了吹，热气慢慢散开。' },
    { id: 'm-bookshop-cat', text: '书店的猫趴在窗台上，尾巴轻轻扫过书脊。' },
    { id: 'm-morning-run', text: '晨跑的人绕过湖边，呼吸在冷空气里变成白雾。' },
    { id: 'm-old-street', text: '老城的石板路被雨水洗得发亮，墙角的青苔更绿了。' },
    { id: 'm-courier', text: '快递员把箱子放在门口，响了两下门铃。' },
    { id: 'm-last-bus', text: '夜深了，末班车缓缓驶出站台，车厢里只剩下几个人。' },
    { id: 'm-sewing', text: '她在灯下缝补校服，针脚细密又整齐。' },
    { id: 'm-fishing-lights', text: '海面上浮着几盏渔火，像落在水里的星子。' },
    { id: 'm-first-snow', text: '第一场雪落在屋顶上，孩子们伸手去接。' },
    { id: 'm-park-bench', text: '公园的长椅上坐着一对老人，他们静静地看湖。' },
    { id: 'm-repair-shop', text: '修车铺的师傅拧紧最后一颗螺丝，擦了擦手上的油。' },
    { id: 'm-bakery', text: '新烤的面包香飘满小巷，排队的人缩着脖子。' },
    { id: 'm-boat-rope', text: '木船靠码头时，船夫把缆绳在木桩上绕了两圈。' },
    { id: 'm-bamboo', text: '竹林里风一起，叶片便沙沙地响个不停。' },
    { id: 'm-garden', text: '清晨的菜园里挂着露珠，黄瓜藤爬满了竹架。' },
    { id: 'm-ticket', text: '他把车票夹进书里，转身走进人潮。' },
    { id: 'm-stage', text: '舞台的帷幕缓缓拉开，台下响起一阵掌声。' },
    { id: 'm-mountain-top', text: '山顶的云散开，露出远处层层叠叠的青山。' },
    { id: 'm-dinner', text: '晚饭后，一家人围着桌子剥花生，说些闲话。' },
    { id: 'm-record', text: '旧唱片在唱机上转着，旋律慢得像一条河。' },
    { id: 'm-playground', text: '操场上传来哨声，孩子们追着一只皮球跑。' },
    { id: 'm-willow', text: '河边的柳枝垂到水面，惊动了正在觅食的小鱼。' },
    { id: 'm-herb-shop', text: '药铺的木柜上摆满小抽屉，空气里浮着草药的苦香。' },
    { id: 'm-umbrella', text: '他把伞倾向她那边，自己的肩膀湿了一半。' },
    { id: 'm-ditch', text: '稻田边的水渠哗哗地流，青蛙躲在草叶下叫。' },
    { id: 'm-night-market', text: '夜市的灯一盏盏亮起来，烤串的烟混着笑声。' },
    { id: 'm-sea-waves', text: '汹涌的海浪拍打着礁石，几只海鸟在风里盘旋。' },
    { id: 'm-mom-horse', text: '妈妈骑马，马慢，妈妈骂马。' },
    { id: 'm-bird-cloud', text: '小鸟飞，白云飘。' },
    { id: 'm-spring-wind', text: '春风吹，花满园。' },
    { id: 'm-see-sea', text: '我们去看海。' },
    { id: 'm-sun-moon', text: '日月明，山水清。' },
    { id: 'm-rain-stop', text: '风停了，雨停了。' },
    { id: 'm-evening-lake', text: '晚风吹过湖面，柳枝轻轻摇。' },
    { id: 'm-small-boat', text: '小船慢慢划过湖心，船尾拖着一道水纹。' },
    { id: 'm-snow-pine', text: '雪落在松枝上，远山像一幅淡墨的画。' },
    { id: 'm-moon-window', text: '月光照进窗里，桌上的茶杯冒着热气。' },
    { id: 'm-bridge-fish', text: '桥下的水很清，几条小鱼游来游去。' },
    { id: 'm-osmanthus', text: '院子里种着两棵桂花树，秋天一到满院都是香的。' }
  ];

  function isObject(v) {
    return !!v && typeof v === 'object' && !Array.isArray(v);
  }

  function num(v, fallback) {
    const n = Number(v);
    return Number.isFinite(n) ? n : (fallback || 0);
  }

  function clampInt(v, min, max) {
    const n = Math.floor(num(v, 0));
    return Math.max(min, Math.min(max, n));
  }

  function toSet(list) {
    if (!list) return new Set();
    // 跨 realm 的 Set 不能只靠 instanceof 判断；数组与任何可迭代集合都接受。
    if (Array.isArray(list) || typeof list[Symbol.iterator] === 'function') return new Set(Array.from(list));
    return new Set();
  }

  function randomPick(list, rng) {
    if (!list.length) return null;
    const rand = rng || Math.random;
    return list[Math.min(list.length - 1, Math.floor(rand() * list.length))];
  }

  function permutations(list) {
    if (list.length <= 1) return [list.slice()];
    const out = [];
    list.forEach((item, i) => {
      const rest = list.slice(0, i).concat(list.slice(i + 1));
      permutations(rest).forEach((tail) => out.push([item].concat(tail)));
    });
    return out;
  }

  function cartesian(lists) {
    let out = [[]];
    lists.forEach((list) => {
      const next = [];
      out.forEach((prefix) => list.forEach((v) => next.push(prefix.concat([v]))));
      out = next;
    });
    return out;
  }

  /* ======================================================================
     记忆卡卡组 = 26 个键位卡，覆盖 34 个韵母；双韵母键（K/L/O/V/Y/S/X/R）必须两个都答对
     ====================================================================== */
  function finalsForKey(key) {
    const scheme = window.XHScheme;
    if (!scheme) return [];
    if (scheme.FINALS_BY_KEY && Array.isArray(scheme.FINALS_BY_KEY[key])) return scheme.FINALS_BY_KEY[key].slice();
    if (scheme.FINAL_TO_KEY && Array.isArray(scheme.ALL_FINALS)) {
      return scheme.ALL_FINALS.filter((f) => scheme.FINAL_TO_KEY[f] === key);
    }
    return [];
  }

  function buildData(engine) {
    if (!engine || typeof engine.analyze !== 'function') {
      throw new Error('缺少拼音引擎，无法构建记忆卡。');
    }
    const scheme = window.XHScheme;
    if (!scheme || !Array.isArray(scheme.ALL_FINALS) || !scheme.FINAL_TO_KEY) {
      throw new Error('缺少键位表，无法构建记忆卡。');
    }
    const byId = {};
    let keys = scheme.FINALS_BY_KEY ? Object.keys(scheme.FINALS_BY_KEY) : [];
    if (!keys.length) {
      keys = [];
      scheme.ALL_FINALS.forEach((f) => {
        const k = String(scheme.FINAL_TO_KEY[f] || '').toLowerCase();
        if (k && keys.indexOf(k) < 0) keys.push(k);
      });
    }
    const deck = keys.map((keyRaw) => {
      const key = String(keyRaw || '').toLowerCase();
      if (!/^[a-z]$/.test(key)) throw new Error('键位非法：' + keyRaw);
      const finals = finalsForKey(key);
      if (!finals.length) throw new Error('键位没有韵母：' + key);
      const card = {
        id: key,
        key,
        keyLabel: key.toUpperCase(),
        finals,
        finalLabel: finals.join(' / '),
        final: finals.length === 1 ? finals[0] : finals.join(' / '),
        isMulti: finals.length > 1
      };
      byId[key] = card;
      finals.forEach((f) => { byId[f] = card; });
      return card;
    });
    const covered = new Set();
    deck.forEach((card) => card.finals.forEach((f) => covered.add(f)));
    scheme.ALL_FINALS.forEach((f) => {
      if (!covered.has(f)) throw new Error('卡组缺少韵母：' + f);
      if (!byId[f]) throw new Error('卡组韵母未映射：' + f);
    });

    const sentences = [];
    const seenText = new Set();
    SENTENCE_BANK.forEach((def) => {
      if (seenText.has(def.text)) throw new Error('句子重复：' + def.text);
      seenText.add(def.text);
      const raw = engine.analyze(def.text);
      const units = (raw.units || []).map((u) => ({
        char: u.char,
        charIndex: Number(u.charIndex),
        pinyin: u.pinyin || u.pinyinPlain || '',
        pinyinPlain: u.pinyinPlain || '',
        initial: u.initial || '',
        final: u.final || '',
        initialKey: u.initialKey || '',
        finalKey: u.finalKey || '',
        code: String(u.code || '').toLowerCase(),
        zeroInitial: !!u.zeroInitial
      })).filter((u) => u.char && /^[a-z]{2}$/.test(u.code) && Number.isFinite(u.charIndex));

      if (!units.length) throw new Error('记忆卡句子没有可用汉字：' + def.text);
      units.forEach((u) => {
        if (u.zeroInitial) throw new Error('记忆卡句子不应包含零声母：' + def.text + ' → ' + u.char);
        if (!u.final || !u.pinyinPlain) throw new Error('记忆卡句子缺少韵母：' + def.text + ' → ' + u.char);
        if (!byId[u.final]) throw new Error('记忆卡句子包含卡组外的韵母：' + def.text + ' → ' + u.char + ' / ' + u.final);
      });

      const finals = [];
      units.forEach((u) => {
        if (finals.indexOf(u.final) < 0) finals.push(u.final);
      });
      sentences.push({
        id: def.id,
        text: def.text,
        units,
        finals,
        totalUnits: units.length
      });
    });

    return { sentences, deck, byId };
  }

  /* ======================================================================
     句子与出题调度
     ====================================================================== */
  function sentenceReady(sentence, practiced) {
    if (!sentence || !Array.isArray(sentence.finals) || !sentence.finals.length) return false;
    const set = toSet(practiced);
    return sentence.finals.every((final) => set.has(final));
  }

  function recentSentenceSet(recent) {
    if (!recent) return new Set();
    if (typeof recent === 'string') return new Set([recent]);
    return toSet(recent);
  }

  /**
   * 选择下一句目标句：
   * - 避开最近用过的句子（默认最近 4 句）；
   * - 已练得多时，优先选“只差 1–3 个韵母”的句子，保证下一句能在合理张数内出现；
   * - 同条件下选使用次数最少的，避免来回重复；再用随机挑一个。
   * practiced 传已练过的韵母集合；usage 为 { 句子id: 已出次数 }。
   */
  function chooseTargetSentence(sentences, practiced, recent, rng, usage) {
    if (!Array.isArray(sentences) || !sentences.length) return null;
    const practicedSet = toSet(practiced);
    const recentSet = recentSentenceSet(recent);
    let pool = sentences.filter((s) => !recentSet.has(s.id));
    if (!pool.length) pool = sentences.slice();
    const usageMap = isObject(usage) ? usage : {};
    const scored = pool.map((s) => ({
      s,
      newCount: s.finals.filter((f) => !practicedSet.has(f)).length,
      used: Math.max(0, num(usageMap[s.id], 0))
    }));
    let candidates = scored;
    if (practicedSet.size < 6) {
      const short = scored.filter((x) => x.s.finals.length <= 5);
      if (short.length) candidates = short;
    } else {
      const minNew = Math.min.apply(null, scored.map((x) => x.newCount));
      const near = scored.filter((x) => x.newCount <= Math.min(3, minNew + 2));
      if (near.length) candidates = near;
    }
    const minUsed = Math.min.apply(null, candidates.map((x) => x.used));
    const least = candidates.filter((x) => x.used === minUsed);
    const picked = randomPick(least, rng) || randomPick(candidates, rng) || randomPick(pool, rng);
    return picked ? picked.s : null;
  }

  /* 随机藏键位或韵母；复习卡也随机藏一半，只是不再有 3 秒预看。 */
  function pickHiddenRole(rng) {
    const rand = rng || Math.random;
    return rand() < 0.5 ? 'key' : 'final';
  }

  function cardFinals(card) {
    if (!card) return [];
    if (Array.isArray(card.finals) && card.finals.length) return card.finals.slice();
    return card.final ? [String(card.final)] : [];
  }

  function cardFinalLabel(card) {
    const finals = cardFinals(card);
    return String((card && card.finalLabel) || finals.join(' / '));
  }

  /* 藏键位时留下全部韵母（按键）；藏韵母时留下键位（在输入框打出全部韵母）。 */
  function cardQuestion(card, hiddenRole) {
    const hidden = hiddenRole === 'key' ? 'key' : 'final';
    const showFinal = hidden === 'key';
    const finals = cardFinals(card);
    const label = cardFinalLabel(card);
    return {
      hiddenRole: hidden,
      shownRole: showFinal ? 'final' : 'key',
      askRole: showFinal ? 'key' : 'final',
      shownText: showFinal ? label : String(card && card.keyLabel || ''),
      targetKey: String(card && card.key || ''),
      targetText: label,
      targetFinals: finals,
      isMulti: finals.length > 1
    };
  }

  function spellingForms(text) {
    const key = String(text || '').toLowerCase();
    return (SPELLING_FORMS[key] || [key]).slice();
  }

  /**
   * 校验多韵母输入（单韵母是它的特例）：
   * - 大小写不敏感；ü 可打 v / u；可作为整体或按顺序连写，分隔符 `,` `/` `、` 会被忽略；
   * - 顺序不限：ing uai / uai ing / inguai 都算对；
   * - 双韵母**自动识别、自动锁定**：打完整第一个韵母后 lockedCount 变 1，
   *   继续输入第二个即可，不需要打 `/`（分隔符仍兼容）；
   * - complete 表示全部韵母都已打对；prefix 表示还能继续打；
   * - 输入框中的空格仍保留给“空格结束本组”，所以双韵母请连写（或用 `/` `,` 分隔）。
   */
  function matchFinals(finals, buffer) {
    const list = (Array.isArray(finals) ? finals : [finals]).map((f) => String(f || ''));
    const total = list.length;
    const raw = String(buffer || '').toLowerCase().replace(/[\s,，、/／·・]+/g, '');
    if (!raw) return { complete: false, prefix: false, buffer: '', lockedCount: 0 };
    const forms = list.map((f) => spellingForms(f));
    if (!forms.length || forms.some((f) => !f.length)) return { complete: false, prefix: false, buffer: raw, lockedCount: 0 };
    const orders = permutations(forms.map((_, i) => i));
    let complete = false;
    let prefix = false;
    let lockedCount = 0;
    for (const order of orders) {
      const combos = cartesian(order.map((i) => forms[i]));
      for (const combo of combos) {
        const joined = combo.join('');
        if (raw === joined) {
          complete = true;
          prefix = true;
          lockedCount = total;
        } else if (joined.indexOf(raw) === 0) {
          prefix = true;
          // 自动锁定已经完整打出的前几个韵母；剩下的字符是下一个韵母的前缀。
          let consumed = 0;
          let count = 0;
          for (let k = 0; k < combo.length; k += 1) {
            consumed += combo[k].length;
            if (raw.length >= consumed) count += 1;
            else break;
          }
          if (count > lockedCount) lockedCount = count;
        }
        if (complete && prefix) break;
      }
      if (complete && prefix) break;
    }
    return { complete, prefix, buffer: raw, lockedCount: complete ? total : Math.min(lockedCount, Math.max(0, total - 1)) };
  }

  /** 单韵母匹配的兼容入口（旧测试/调用使用）。 */
  function matchSpelling(text, buffer) {
    const res = matchFinals([text], buffer);
    return { complete: res.complete, prefix: res.prefix, buffer: res.buffer };
  }

  /**
   * 权重：每张键位卡基础权重 1，错题本里每错一次 +1。
   * 卡片练习与句子中打错都会累加；错得越多，被随机抽到的概率越高。
   */
  function cardWeight(wrongBookOrArchive, key) {
    let book = wrongBookOrArchive;
    if (isObject(book) && isObject(book.wrongBook)) book = book.wrongBook;
    const entry = book && key ? book[key] : null;
    const count = entry ? Math.max(0, num(isObject(entry) ? entry.count : entry, 0)) : 0;
    return 1 + count;
  }

  function weightForCard(card, wrongBook, weights) {
    if (weights && weights[card.id] != null) {
      const w = num(weights[card.id], 1);
      return w > 0 ? w : 0.0001;
    }
    return Math.max(0.0001, cardWeight(wrongBook || {}, card.id));
  }

  function weightedPick(list, wrongBook, weights, rng) {
    if (!list || !list.length) return null;
    const rand = rng || Math.random;
    const rows = list.map((card, index) => ({
      card,
      index,
      weight: weightForCard(card, wrongBook, weights)
    }));
    const total = rows.reduce((sum, row) => sum + row.weight, 0);
    if (!(total > 0)) return randomPick(list, rng);
    let roll = rand() * total;
    for (const row of rows) {
      roll -= row.weight;
      if (roll < 0) return row.card;
    }
    return rows[rows.length - 1].card;
  }

  function wrongKeySet(wrongBook, weights) {
    const out = new Set();
    if (isObject(wrongBook)) {
      Object.keys(wrongBook).forEach((key) => {
        const entry = wrongBook[key];
        const count = isObject(entry) ? num(entry.count, 0) : num(entry, 0);
        if (count > 0) out.add(key);
      });
    }
    if (isObject(weights)) {
      Object.keys(weights).forEach((key) => {
        if (num(weights[key], 1) > 1) out.add(key);
      });
    }
    return out;
  }

  /**
   * 选下一张卡：
   * - 最近 3 张记忆卡不重复（任何池子都先排除）；
   * - 错题本/已练卡为复习卡：复习卡不再 3 秒预看，直接作答；
   * - 复习卡池按权重抽（错得越多越容易被抽到），错题卡即使只答错、未答对也优先按复习卡处理；
   * - 目标句到期且还缺韵母时优先补目标句的键位；其余保持“新卡为主、隔几张复习”的节奏；
   * - 所有卡都练过时只出复习卡；若池子被最近 3 张占满，才允许回退。
   *
   * opts: { deck, target, cardById, practiced, wrongBook, weights, recentIds, lastId,
   *         completed, due, cardsSinceReview, rng }
   */
  function pickNextCard(opts) {
    const deck = opts.deck || [];
    const byId = opts.cardById || {};
    const practiced = toSet(opts.practiced);
    const wrongBook = isObject(opts.wrongBook) ? opts.wrongBook : {};
    const weights = isObject(opts.weights) ? opts.weights : null;
    const recentSet = new Set(toSet(opts.recentIds || []));
    if (opts.lastId) recentSet.add(opts.lastId);
    const completed = Math.max(0, num(opts.completed, 0));
    const gap = Math.max(0, num(opts.cardsSinceReview, 0));
    const due = !!opts.due;
    const rng = opts.rng || Math.random;
    const target = opts.target;
    const targetIds = target && target.finals ? target.finals : [];
    const wrongKeys = wrongKeySet(wrongBook, weights);

    const isReviewCard = (c) => practiced.has(c.id) || wrongKeys.has(c.id);
    const targetCards = [];
    targetIds.forEach((id) => {
      const c = byId[id];
      if (c && targetCards.indexOf(c) < 0) targetCards.push(c);
    });
    const targetNew = targetCards.filter((c) => !practiced.has(c.id) && !wrongKeys.has(c.id));
    const newCards = deck.filter((c) => !practiced.has(c.id) && !wrongKeys.has(c.id));
    const reviewCards = deck.filter(isReviewCard);

    const notRecent = (list) => list.filter((c) => !recentSet.has(c.id));
    const pick = (list) => weightedPick(list, wrongBook, weights, rng);
    const targetEligible = notRecent(targetNew);
    const reviewEligible = notRecent(reviewCards);
    const newEligible = notRecent(newCards);

    if (due && targetEligible.length) {
      return { card: pick(targetEligible), isReview: false, reason: 'target' };
    }
    if (completed >= 2 && gap >= REVIEW_GAP && reviewEligible.length) {
      return { card: pick(reviewEligible), isReview: true, reason: 'review' };
    }
    if (completed >= 2 && reviewEligible.length && rng() < REVIEW_RATE) {
      return { card: pick(reviewEligible), isReview: true, reason: 'review' };
    }
    if (targetEligible.length && rng() < TARGET_BIAS) {
      return { card: pick(targetEligible), isReview: false, reason: 'target' };
    }
    if (newEligible.length) {
      return { card: pick(newEligible), isReview: false, reason: 'new' };
    }
    if (reviewEligible.length) {
      return { card: pick(reviewEligible), isReview: true, reason: 'review' };
    }
    // 只有极小卡组（或所有可选卡都在最近 3 张里）才会走到这里；优先选错题/复习卡。
    if (reviewCards.length) return { card: pick(reviewCards), isReview: true, reason: 'review' };
    if (newCards.length) return { card: pick(newCards), isReview: false, reason: 'new' };
    return null;
  }

  /* ======================================================================
     记忆卡存档
     ====================================================================== */
  function emptyArchive() {
    return {
      version: ARCHIVE_VERSION,
      cards: {},
      sentences: {},
      wrongBook: {},
      totals: {
        sessions: 0,
        cards: 0,
        reviews: 0,
        newCards: 0,
        firstTry: 0,
        errors: 0,
        attempts: 0,
        totalMs: 0,
        sentences: 0,
        sentenceUnits: 0,
        sentenceFirstTry: 0,
        sentenceErrors: 0,
        sentenceAttempts: 0,
        sentenceTotalMs: 0
      },
      updatedAt: 0
    };
  }

  function normalizeWrongEntry(raw) {
    if (!isObject(raw)) return null;
    const count = clampInt(raw.count, 0, 100000000);
    if (count <= 0) return null;
    const cardCount = clampInt(raw.cardCount, 0, count);
    const sentenceCount = clampInt(raw.sentenceCount, 0, count);
    return {
      count,
      cardCount,
      sentenceCount,
      lastAt: Math.max(0, num(raw.lastAt, 0))
    };
  }

  function normalizeCardRecord(raw) {
    if (!isObject(raw)) return null;
    let key = String(raw.key || '').trim().toLowerCase();
    if (!/^[a-z]$/.test(key)) {
      const id = String(raw.id || '').trim().toLowerCase();
      if (/^[a-z]$/.test(id)) key = id;
      else if (window.XHScheme && window.XHScheme.FINAL_TO_KEY) {
        key = String(window.XHScheme.FINAL_TO_KEY[id] || '').trim().toLowerCase();
      }
    }
    if (!/^[a-z]$/.test(key)) return null;
    let finals = finalsForKey(key);
    if (!finals.length && Array.isArray(raw.finals)) {
      finals = raw.finals.map((f) => String(f || '').trim()).filter(Boolean);
    }
    if (!finals.length && raw.final) finals = [String(raw.final).trim()].filter(Boolean);
    if (!finals.length) return null;
    const done = clampInt(raw.done, 0, 1000000);
    const firstTry = clampInt(raw.firstTry, 0, done);
    const errors = clampInt(raw.errors, 0, 100000000);
    const attempts = Math.max(errors + done, clampInt(raw.attempts, 0, 100000000));
    const totalMs = Math.max(0, num(raw.totalMs, 0));
    const lastMs = Math.max(0, num(raw.lastMs, 0));
    const bestMs = raw.bestMs == null ? null : Math.max(0, num(raw.bestMs, 0));
    const lastAt = Math.max(0, num(raw.lastAt, 0));
    return {
      id: key,
      key,
      keyLabel: key.toUpperCase(),
      finals,
      finalLabel: finals.join(' / '),
      done,
      firstTry,
      errors,
      attempts,
      totalMs,
      bestMs,
      lastMs,
      lastAt,
      lastHidden: raw.lastHidden === 'key' || raw.lastHidden === 'final' ? raw.lastHidden : '',
      lastAccuracy: Math.max(0, Math.min(100, num(raw.lastAccuracy, done ? (firstTry / done) * 100 : 0)))
    };
  }

  function mergeCardRecords(a, b) {
    if (!a) return b;
    if (!b) return a;
    const latest = (b.lastAt || 0) >= (a.lastAt || 0) ? b : a;
    let bestMs = null;
    if (a.bestMs != null || b.bestMs != null) {
      const values = [a.bestMs, b.bestMs].filter((v) => v != null);
      bestMs = Math.min.apply(null, values);
    }
    return {
      id: a.id,
      key: a.key,
      keyLabel: a.keyLabel,
      finals: a.finals,
      finalLabel: a.finalLabel,
      done: a.done + b.done,
      firstTry: a.firstTry + b.firstTry,
      errors: a.errors + b.errors,
      attempts: a.attempts + b.attempts,
      totalMs: a.totalMs + b.totalMs,
      bestMs,
      lastMs: latest.lastMs,
      lastAt: latest.lastAt,
      lastHidden: latest.lastHidden,
      lastAccuracy: latest.lastAccuracy
    };
  }

  function normalizeSentenceRecord(raw, id) {
    if (!isObject(raw)) return null;
    const sid = String(raw.id || id || '').trim();
    if (!sid) return null;
    const done = clampInt(raw.done, 0, 1000000);
    const units = clampInt(raw.units, 0, 1000000);
    const firstTryUnits = clampInt(raw.firstTryUnits, 0, units);
    const errors = clampInt(raw.errors, 0, 100000000);
    const attempts = Math.max(errors + units, clampInt(raw.attempts, 0, 100000000));
    const totalMs = Math.max(0, num(raw.totalMs, 0));
    const lastMs = Math.max(0, num(raw.lastMs, 0));
    const bestMs = raw.bestMs == null ? null : Math.max(0, num(raw.bestMs, 0));
    return {
      id: sid,
      text: String(raw.text || ''),
      done,
      units,
      firstTryUnits,
      errors,
      attempts,
      totalMs,
      bestMs,
      lastMs,
      lastAt: Math.max(0, num(raw.lastAt, 0)),
      lastAccuracy: Math.max(0, Math.min(100, num(raw.lastAccuracy, units ? (firstTryUnits / units) * 100 : 0)))
    };
  }

  function normalizeArchive(raw) {
    const out = emptyArchive();
    // v1 的“音节卡”存档与 v2 的“键位↔韵母/键位卡”不兼容，直接丢弃旧存档。
    if (!isObject(raw) || Number(raw.version) !== ARCHIVE_VERSION) return out;
    if (isObject(raw.cards)) {
      Object.keys(raw.cards).forEach((id) => {
        const c = normalizeCardRecord(raw.cards[id]);
        if (!c) return;
        out.cards[c.id] = out.cards[c.id] ? mergeCardRecords(out.cards[c.id], c) : c;
      });
    }
    if (isObject(raw.sentences)) {
      Object.keys(raw.sentences).forEach((id) => {
        const s = normalizeSentenceRecord(raw.sentences[id], id);
        if (s) out.sentences[s.id] = s;
      });
    }
    if (isObject(raw.wrongBook)) {
      Object.keys(raw.wrongBook).forEach((keyRaw) => {
        const key = String(keyRaw || '').trim().toLowerCase();
        if (!/^[a-z]$/.test(key)) return;
        const entry = normalizeWrongEntry(raw.wrongBook[keyRaw]);
        if (entry) out.wrongBook[key] = entry;
      });
    }
    // 旧 v2 存档没有 wrongBook：用卡片 errors 初始化；新存档以 wrongBook 为准（它包含句子里的错误）。
    Object.keys(out.cards).forEach((key) => {
      const c = out.cards[key];
      const cur = out.wrongBook[key];
      if (!cur && c.errors > 0) {
        out.wrongBook[key] = { count: c.errors, cardCount: c.errors, sentenceCount: 0, lastAt: c.lastAt };
      }
    });

    const rt = isObject(raw.totals) ? raw.totals : {};
    const cards = Object.keys(out.cards).map((id) => out.cards[id]);
    const sentences = Object.keys(out.sentences).map((id) => out.sentences[id]);
    const sums = {
      cards: cards.reduce((a, c) => a + c.done, 0),
      firstTry: cards.reduce((a, c) => a + c.firstTry, 0),
      errors: cards.reduce((a, c) => a + c.errors, 0),
      attempts: cards.reduce((a, c) => a + c.attempts, 0),
      totalMs: cards.reduce((a, c) => a + c.totalMs, 0),
      sentences: sentences.reduce((a, s) => a + s.done, 0),
      sentenceUnits: sentences.reduce((a, s) => a + s.units, 0),
      sentenceFirstTry: sentences.reduce((a, s) => a + s.firstTryUnits, 0),
      sentenceErrors: sentences.reduce((a, s) => a + s.errors, 0),
      sentenceAttempts: sentences.reduce((a, s) => a + s.attempts, 0),
      sentenceTotalMs: sentences.reduce((a, s) => a + s.totalMs, 0)
    };
    out.totals = {
      sessions: clampInt(rt.sessions, 0, 1000000),
      cards: Math.max(sums.cards, clampInt(rt.cards, 0, 100000000)),
      reviews: Math.max(clampInt(rt.reviews, 0, 100000000), Math.max(0, clampInt(rt.cards, 0, 100000000) - clampInt(rt.newCards, 0, 100000000))),
      newCards: clampInt(rt.newCards, 0, 100000000),
      firstTry: Math.max(sums.firstTry, clampInt(rt.firstTry, 0, 100000000)),
      errors: Math.max(sums.errors, clampInt(rt.errors, 0, 100000000)),
      attempts: Math.max(sums.attempts, clampInt(rt.attempts, 0, 100000000)),
      totalMs: Math.max(sums.totalMs, Math.max(0, num(rt.totalMs, 0))),
      sentences: Math.max(sums.sentences, clampInt(rt.sentences, 0, 100000000)),
      sentenceUnits: Math.max(sums.sentenceUnits, clampInt(rt.sentenceUnits, 0, 100000000)),
      sentenceFirstTry: Math.max(sums.sentenceFirstTry, clampInt(rt.sentenceFirstTry, 0, 100000000)),
      sentenceErrors: Math.max(sums.sentenceErrors, clampInt(rt.sentenceErrors, 0, 100000000)),
      sentenceAttempts: Math.max(sums.sentenceAttempts, clampInt(rt.sentenceAttempts, 0, 100000000)),
      sentenceTotalMs: Math.max(sums.sentenceTotalMs, Math.max(0, num(rt.sentenceTotalMs, 0)))
    };
    out.updatedAt = Math.max(0, num(raw.updatedAt, 0));
    return out;
  }

  /**
   * 记录一次卡片作答（答对或答错都算一次 done）。
   * 错题本由 noteWrong 单独累加，这样答错后即使立刻结算也不会丢错题。
   */
  function recordCard(archive, record, now) {
    const out = normalizeArchive(archive);
    const ts = now == null ? Date.now() : num(now, Date.now());
    let key = String(record && record.key || '').trim().toLowerCase();
    if (!/^[a-z]$/.test(key) && record) {
      const id = String(record.id || '').trim().toLowerCase();
      if (/^[a-z]$/.test(id)) key = id;
      else if (window.XHScheme && window.XHScheme.FINAL_TO_KEY) key = String(window.XHScheme.FINAL_TO_KEY[id] || '').trim().toLowerCase();
    }
    if (!/^[a-z]$/.test(key)) return out;
    const source = record || {};
    const old = out.cards[key] || normalizeCardRecord({
      key,
      done: 0,
      firstTry: 0,
      errors: 0,
      attempts: 0,
      totalMs: 0,
      bestMs: null,
      lastMs: 0,
      lastAt: 0,
      lastHidden: '',
      lastAccuracy: 0
    });
    const done = old.done + 1;
    const firstTry = old.firstTry + (source.firstTry ? 1 : 0);
    const errors = old.errors + Math.max(0, clampInt(source.errors, 0, 1000000));
    const attempts = old.attempts + Math.max(1, clampInt(source.attempts, 1, 1000000));
    const elapsed = Math.max(0, num(source.elapsedMs, 0));
    const totalMs = old.totalMs + elapsed;
    const finals = finalsForKey(key);
    out.cards[key] = {
      id: key,
      key,
      keyLabel: key.toUpperCase(),
      finals,
      finalLabel: finals.join(' / '),
      done,
      firstTry,
      errors,
      attempts,
      totalMs,
      bestMs: old.bestMs == null ? elapsed : Math.min(old.bestMs, elapsed),
      lastMs: elapsed,
      lastAt: ts,
      lastHidden: source.hiddenRole === 'key' || source.hiddenRole === 'final' ? source.hiddenRole : old.lastHidden,
      lastAccuracy: source.firstTry ? 100 : 0
    };
    out.totals.cards += 1;
    out.totals.firstTry += source.firstTry ? 1 : 0;
    out.totals.errors += Math.max(0, clampInt(source.errors, 0, 1000000));
    out.totals.attempts += Math.max(1, clampInt(source.attempts, 1, 1000000));
    out.totals.totalMs += elapsed;
    if (source.isReview) out.totals.reviews += 1;
    else out.totals.newCards += 1;
    out.updatedAt = ts;
    return out;
  }

  /**
   * 打错一次：立即记进错题本并返回新存档（调用方负责保存）。
   * source: 'card'（记忆卡练习）或 'sentence'（句子跟打）。
   */
  function noteWrong(archive, keyRaw, source, now) {
    const out = normalizeArchive(archive);
    const key = String(keyRaw || '').trim().toLowerCase();
    if (!/^[a-z]$/.test(key)) return out;
    const ts = now == null ? Date.now() : num(now, Date.now());
    const cur = out.wrongBook[key] || { count: 0, cardCount: 0, sentenceCount: 0, lastAt: 0 };
    cur.count += 1;
    if (source === 'sentence') cur.sentenceCount += 1;
    else cur.cardCount += 1;
    cur.lastAt = ts;
    out.wrongBook[key] = cur;
    out.updatedAt = ts;
    return out;
  }

  function recordSentence(archive, record, now) {
    const out = normalizeArchive(archive);
    const ts = now == null ? Date.now() : num(now, Date.now());
    const id = String(record && record.id || '').trim();
    if (!id) return out;
    const units = Math.max(1, clampInt(record.units, 1, 100000));
    const firstTryUnits = Math.max(0, Math.min(units, clampInt(record.firstTryUnits, 0, units)));
    const old = out.sentences[id] || {
      id,
      text: '',
      done: 0,
      units: 0,
      firstTryUnits: 0,
      errors: 0,
      attempts: 0,
      totalMs: 0,
      bestMs: null,
      lastMs: 0,
      lastAt: 0,
      lastAccuracy: 0
    };
    const done = old.done + 1;
    const totalUnits = old.units + units;
    const totalFirstTry = old.firstTryUnits + firstTryUnits;
    const errors = old.errors + Math.max(0, clampInt(record.errors, 0, 1000000));
    const attempts = old.attempts + Math.max(units, clampInt(record.attempts, units, 1000000));
    const elapsed = Math.max(0, num(record.elapsedMs, 0));
    const totalMs = old.totalMs + elapsed;
    out.sentences[id] = {
      id,
      text: String(record.text || old.text || ''),
      done,
      units: totalUnits,
      firstTryUnits: totalFirstTry,
      errors,
      attempts,
      totalMs,
      bestMs: old.bestMs == null ? elapsed : Math.min(old.bestMs, elapsed),
      lastMs: elapsed,
      lastAt: ts,
      lastAccuracy: totalUnits ? (totalFirstTry / totalUnits) * 100 : 0
    };
    out.totals.sentences += 1;
    out.totals.sentenceUnits += units;
    out.totals.sentenceFirstTry += firstTryUnits;
    out.totals.sentenceErrors += Math.max(0, clampInt(record.errors, 0, 1000000));
    out.totals.sentenceAttempts += Math.max(units, clampInt(record.attempts, units, 1000000));
    out.totals.sentenceTotalMs += elapsed;
    out.updatedAt = ts;
    return out;
  }

  function noteSession(archive, now) {
    const out = normalizeArchive(archive);
    out.totals.sessions += 1;
    out.updatedAt = now == null ? Date.now() : num(now, Date.now());
    return out;
  }

  function archiveSummary(archive, deckSize) {
    const a = normalizeArchive(archive);
    const cards = Object.keys(a.cards).map((id) => {
      const c = a.cards[id];
      const wrongCount = Math.max(0, num((a.wrongBook[id] || {}).count, 0));
      return Object.assign({}, c, { wrongCount, weight: 1 + wrongCount });
    }).sort((x, y) => y.lastAt - x.lastAt);
    const sentences = Object.keys(a.sentences).map((id) => a.sentences[id]).sort((x, y) => y.lastAt - x.lastAt);
    const done = cards.reduce((sum, c) => sum + c.done, 0);
    const firstTry = cards.reduce((sum, c) => sum + c.firstTry, 0);
    const totalMs = cards.reduce((sum, c) => sum + c.totalMs, 0);
    const sentenceUnitsDone = sentences.reduce((sum, s) => sum + s.units, 0);
    const sentenceFirstTry = sentences.reduce((sum, s) => sum + s.firstTryUnits, 0);
    const wrongKeys = Object.keys(a.wrongBook).filter((k) => (a.wrongBook[k].count || 0) > 0);
    const sentenceUsage = {};
    Object.keys(a.sentences).forEach((id) => { sentenceUsage[id] = a.sentences[id].done; });
    return {
      deckSize: Math.max(0, num(deckSize, 0)),
      cardsPracticed: cards.length,
      cardsDone: done,
      cardFirstTry: firstTry,
      cardAccuracy: done ? (firstTry / done) * 100 : 0,
      averageMs: done ? totalMs / done : 0,
      cards,
      wrongBook: a.wrongBook,
      wrongBookCount: wrongKeys.length,
      wrongBookTotal: wrongKeys.reduce((sum, k) => sum + a.wrongBook[k].count, 0),
      sentenceUsage,
      sentenceCount: sentences.length,
      sentenceDone: sentences.reduce((sum, s) => sum + s.done, 0),
      sentenceUnitsDone,
      sentenceFirstTry,
      sentenceAccuracy: sentenceUnitsDone ? (sentenceFirstTry / sentenceUnitsDone) * 100 : 0,
      sentences,
      totals: a.totals,
      updatedAt: a.updatedAt,
      hasData: cards.length > 0 || sentences.length > 0 || wrongKeys.length > 0
    };
  }

  window.XHMemory = {
    PREVIEW_MS,
    SENTENCE_EVERY,
    REVIEW_GAP,
    REVIEW_RATE,
    TARGET_BIAS,
    RECENT_CARD_WINDOW,
    RECENT_SENTENCE_WINDOW,
    RETRY_FEEDBACK_MS,
    SENTENCE_BANK,
    buildData,
    sentenceReady,
    chooseTargetSentence,
    pickHiddenRole,
    cardQuestion,
    spellingForms,
    matchSpelling,
    matchFinals,
    cardWeight,
    weightedPick,
    pickNextCard,
    emptyArchive,
    normalizeArchive,
    recordCard,
    noteWrong,
    recordSentence,
    noteSession,
    archiveSummary
  };
})();
