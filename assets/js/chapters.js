/* 鹤键 · 小鹤双拼练习 — TXT 章节识别（无依赖，file:// 可用）
 *
 * 目标：把常见中文小说 TXT 里的“第X章 / 第X回 / 第X节 / 序章 / 楔子 / Chapter N”
 * 识别成章节；章节标题不参与跟打，正文按章节分区。没有识别到章节的文本仍按整篇导入。
 */
(function () {
  'use strict';

  const CN_NUM = '0-9０-９零〇一二两三四五六七八九十百千万';
  const RE_DECOR_EDGE = /^[\s#=*\-—–_~·]+|[\s#=*\-—–_~·]+$/g;

  function countHanzi(text) {
    return (String(text || '').match(/[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/g) || []).length;
  }

  function cleanHeading(line) {
    let t = String(line || '').replace(/\u3000/g, ' ').replace(/\s+/g, ' ').trim();
    if (!t) return '';
    // 支持常见装饰：## 标题、=== 标题 ===、【标题】、[标题]
    t = t.replace(/^#{1,6}\s*/, '');
    t = t.replace(RE_DECOR_EDGE, '').trim();
    if (/^[【\[].*[】\]]$/.test(t)) t = t.slice(1, -1).trim();
    t = t.replace(/^(?:正文|VIP|vip)\s*[:：]?\s*/, '').replace(/\s+/g, ' ').trim();
    return t;
  }

  /**
   * 判断一行是不是章节/卷标题。
   * 返回 { kind: 'chapter' | 'volume', title } 或 null。
   * 保守规则：整行匹配、长度受限，避免把正文句子当成标题。
   */
  function classifyHeading(line) {
    const t = cleanHeading(line);
    if (!t || t.length > 60) return null;
    // 带句末标点的整行通常是正文，不是标题（“第一章 初遇，是我最喜欢的一章。”）
    if (/[。！？；]/.test(t)) return null;

    // 第X章 / 第X回 / 第X节（允许“第一章 初遇”“第1章：初遇”“第001章”）
    if (new RegExp('^第\\s*[' + CN_NUM + ']+\\s*[章回节](?:$|[\\s:：、.．\\-—_·])').test(t)) {
      return { kind: 'chapter', title: t };
    }
    // 没有分隔符的“第一章初遇”：仅当剩余部分很短、没有句读且不像叙述时接受
    const noSep = t.match(new RegExp('^第\\s*[' + CN_NUM + ']+\\s*[章回节](.*)$'));
    if (noSep) {
      const rest = noSep[1].trim();
      if (rest && rest.length <= 22 && !/[。！？；，,!?;]/.test(rest) &&
          !/^[的地得了是在有和与就都也又还只才把被给让从向对说着过而且但却更最不没很我你他她它们这那]/.test(rest)) {
        return { kind: 'chapter', title: t };
      }
    }
    // 第X卷 / 第X部 / 第X集 / 第X篇
    if (new RegExp('^第\\s*[' + CN_NUM + ']+\\s*[卷部集篇](?:$|[\\s:：、.．\\-—_·])').test(t)) {
      return { kind: 'volume', title: t };
    }
    // 特殊章节
    if (/^(?:序章|序言|楔子|引子|前言|后记|尾声|终章|大结局|番外(?:\s*[0-9一二三四五六七八九十]+)?)(?:$|[\s:：、.．\-—_·])/.test(t)) {
      return { kind: 'chapter', title: t };
    }
    // 英文 Chapter N
    if (/^chapter\s*(?:[0-9]+|[ivxlcdm]+)\b/i.test(t)) {
      return { kind: 'chapter', title: t };
    }
    return null;
  }

  /**
   * 识别章节。
   * 返回 [{ id, title, start, end, chars }]，start/end 是“正文内容”在原字符串里的偏移
   * （不含章节标题行；标题由 UI 单独显示）。没有识别到章节时返回 []。
   * 要求传入的文本已经做过换行归一化（\r\n → \n），与文章存储的 text 保持一致。
   */
  function detectChapters(text) {
    const src = String(text || '');
    if (!src) return [];
    const parts = src.split('\n');
    const heads = [];
    let pos = 0;
    for (let i = 0; i < parts.length; i += 1) {
      const line = parts[i];
      const info = { start: pos, end: pos + line.length, contentStart: Math.min(src.length, pos + line.length + 1) };
      const hit = classifyHeading(line);
      if (hit) heads.push(Object.assign({}, hit, info));
      pos += line.length + 1;
    }
    if (!heads.length) return [];

    // 有“章/回/节”时只按这些切；只有“卷/部/集/篇”时退化为按卷切。
    let useHeads = heads.filter((h) => h.kind === 'chapter');
    if (!useHeads.length) useHeads = heads.map((h) => Object.assign({}, h, { kind: 'chapter' }));
    if (!useHeads.length) return [];

    const rawChapters = [];
    // 第一个章节之前若有正文（书名页、序、引子），单独成为“开篇”
    if (useHeads[0].start > 0) {
      const pre = src.slice(0, useHeads[0].start);
      if (countHanzi(pre) > 0) rawChapters.push({ title: '开篇', start: 0, end: useHeads[0].start });
    }
    useHeads.forEach((h, idx) => {
      const next = useHeads[idx + 1];
      const end = next ? next.start : src.length;
      rawChapters.push({ title: h.title, start: h.contentStart, end });
    });

    const out = [];
    rawChapters.forEach((c) => {
      const start = Math.max(0, Math.min(src.length, c.start));
      const end = Math.max(start, Math.min(src.length, c.end));
      const chars = countHanzi(src.slice(start, end));
      if (!chars) return;
      out.push({
        id: 'ch-' + (out.length + 1),
        title: String(c.title || '未命名章节').slice(0, 80),
        start,
        end,
        chars
      });
    });
    return out;
  }

  window.XHChapters = {
    detectChapters,
    classifyHeading,
    cleanHeading,
    countHanzi
  };
})();
