# -*- coding: utf-8 -*-
"""Reference implementation of the 小鹤双拼 (Xiaohe Shuangpin) sound-code mapping.

Canonical sources (see docs/xiaohe-spec.md for URLs):
  * 小鹤官方「小鹤入门 · 1.1 双拼（音）」看云
  * 小鹤音形 10.9c 官方码表 (single-char 音码 prefixes)
  * Rime double_pinyin_flypy.schema.yaml
  * Bilibili「小小输入法简介」整体认读音节表
"""
import re
import unicodedata

# ---- initials (23) -------------------------------------------------------
# y and w are treated as initials; zh/ch/sh move to v/i/u.
INITIAL_KEYS = {
    'b': 'b', 'p': 'p', 'm': 'm', 'f': 'f', 'd': 'd', 't': 't',
    'n': 'n', 'l': 'l', 'g': 'g', 'k': 'k', 'h': 'h', 'j': 'j',
    'q': 'q', 'x': 'x', 'zh': 'v', 'ch': 'i', 'sh': 'u', 'r': 'r',
    'z': 'z', 'c': 'c', 's': 's', 'y': 'y', 'w': 'w',
}

# ---- finals (34 keyed + er special) --------------------------------------
# canonical phonological final -> key.  For the written-form aliases see
# FINAL_WRITTEN_ALIASES below.
FINAL_KEYS = {
    'a': 'a', 'o': 'o', 'e': 'e', 'i': 'i', 'u': 'u', 'ü': 'v',
    'ai': 'd', 'ei': 'w', 'ui': 'v', 'ao': 'c', 'ou': 'z',
    'iu': 'q', 'ie': 'p', 'üe': 't',
    'an': 'j', 'en': 'f', 'in': 'b', 'un': 'y', 'ün': 'y',
    'ang': 'h', 'eng': 'g', 'ing': 'k', 'ong': 's',
    'ia': 'x', 'ua': 'x', 'uo': 'o', 'uai': 'k', 'uan': 'r', 'üan': 'r',
    'iao': 'n', 'ian': 'm', 'iang': 'l', 'uang': 'l', 'iong': 's',
}

# written-form final (ASCII pinyin, ü written v) -> key.
# This is what the syllable encoder actually consumes.
WRITTEN_FINAL_KEYS = {
    'a': 'a', 'o': 'o', 'e': 'e', 'i': 'i', 'u': 'u', 'v': 'v',
    'ai': 'd', 'ei': 'w', 'ui': 'v', 'ao': 'c', 'ou': 'z',
    'iu': 'q', 'ie': 'p', 'ue': 't', 've': 't', 'üe': 't',
    'an': 'j', 'en': 'f', 'in': 'b', 'un': 'y',
    'ang': 'h', 'eng': 'g', 'ing': 'k', 'ong': 's',
    'ia': 'x', 'ua': 'x', 'uo': 'o', 'uai': 'k',
    'uan': 'r', 'iao': 'n', 'ian': 'm', 'iang': 'l', 'uang': 'l', 'iong': 's',
    'ü': 'v', 'üan': 'r', 'ün': 'y',
}

# ---- zero-initial syllables ----------------------------------------------
# 12 zero-initial syllables listed by 小鹤 official help (5_3lingshengmu):
# a, o, e, ai, ei, ao, ou, an, en, er, ang, eng
ZERO_INITIALS = {
    'a': 'aa', 'o': 'oo', 'e': 'ee',
    'ai': 'ai', 'ei': 'ei', 'ao': 'ao', 'ou': 'ou',
    'an': 'an', 'en': 'en', 'er': 'er',
    'ang': 'ah', 'eng': 'eg',
}

# ---- syllabic nasal interjections (official 小鹤音形 10.9c special codes) ----
SYLLABIC_NASALS = {
    'm': 'om',     # 呣 / 呒
    'n': 'on',     # 嗯 / 唔
    'ng': 'og',    # 嗯 / 唔
}

INITIALS_ORDER = ['b', 'p', 'm', 'f', 'd', 't', 'n', 'l', 'g', 'k', 'h',
                  'j', 'q', 'x', 'zh', 'ch', 'sh', 'r', 'z', 'c', 's', 'y', 'w']
# longest first so zh/ch/sh win over z/c/s
_INITIAL_RE = re.compile(r'^(zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])')


def normalize_pinyin(s):
    """Normalise a pinyin reading to lowercase ASCII, ü -> v, no tones.

    Handles pypinyin tone-marked values (e.g. lüè, ńg, m̄).
    """
    s = s.strip().lower()
    if not s:
        return s
    # ü and its tone forms -> v (before NFD, since NFD would drop the diaeresis)
    for ch in 'üǖǘǚǜ':
        s = s.replace(ch, 'v')
    # syllabic nasals with tone marks
    for ch in 'ńňǹḿ':
        s = s.replace(ch, {'ń': 'n', 'ň': 'n', 'ǹ': 'n', 'ḿ': 'm'}[ch])
    s = s.replace('m̄', 'm').replace('m̀', 'm')
    # ê (and tone forms) is a marginal final; normalise to e for the syllable
    # inventory (诶 is normally typed ei; see spec notes)
    for ch in 'êếề':
        s = s.replace(ch, 'e')
    s = unicodedata.normalize('NFD', s)
    s = ''.join(c for c in s if unicodedata.category(c) != 'Mn')
    s = s.replace('ü', 'v')
    return s


def split_syllable(ascii_syllable):
    """Split an ASCII pinyin syllable into (initial, written_final).

    Zero-initial syllables return ('', final). y/w are returned as initials.
    """
    s = normalize_pinyin(ascii_syllable)
    m = _INITIAL_RE.match(s)
    if m:
        return m.group(1), s[m.end():]
    return '', s


def code_of(ascii_syllable):
    """Return the canonical two-key Xiaohe code, or None if not encodable.

    For syllabic nasals (m/n/ng) the official special code is returned.
    """
    s = normalize_pinyin(ascii_syllable)
    if s in SYLLABIC_NASALS:
        return SYLLABIC_NASALS[s]
    if s == 'er':
        return 'er'
    if s in ZERO_INITIALS:
        return ZERO_INITIALS[s]
    initial, final = split_syllable(s)
    if not initial:
        return None
    if final not in WRITTEN_FINAL_KEYS:
        return None
    return INITIAL_KEYS[initial] + WRITTEN_FINAL_KEYS[final]


def code_of_full_pinyin(full_pinyin):
    """Encode a full-pinyin syllable using standard written orthography.

    Accepts ü or v for the n/l + ü finals, and accepts the u spelling after
    j/q/x/y (ju, qu, xu, yu, jue, juan, jun, ...).
    """
    s = full_pinyin.strip().lower().replace('ü', 'v')
    return code_of(s)


def decompose(ascii_syllable):
    """Return dict with initial/final decomposition for canonical syllables.

    For y/w syllables the 'final' is the orthographic remainder (e.g. yao ->
    ('y', 'ao')); for ju/qu/xu/yu the final is written 'u' (not 'ü'), matching
    the official code.  For nv/lv the final is 'v' (ü).
    """
    s = normalize_pinyin(ascii_syllable)
    if s in ZERO_INITIALS:
        return {'initial': '', 'final': s, 'zeroInitial': True}
    initial, final = split_syllable(s)
    return {'initial': initial, 'final': final, 'zeroInitial': False}


# ---- Rime double_pinyin_flypy speller algebra (for alias analysis) --------
# Copied verbatim (order preserved) from
# https://raw.githubusercontent.com/rime/rime-double-pinyin/master/double_pinyin_flypy.schema.yaml
RIME_ALGEBRA = [
    ('erase', r'^xx$', ''),
    ('derive', r'^([jqxy])u$', r'\1v'),
    ('derive', r'^([aoe])([ioun])$', r'\1\1\2'),
    ('xform', r'^([aoe])(ng)?$', r'\1\1\2'),
    ('xform', r'iu$', 'Q'),
    ('xform', r'(.)ei$', r'\1W'),
    ('xform', r'uan$', 'R'),
    ('xform', r'[uv]e$', 'T'),
    ('xform', r'un$', 'Y'),
    ('xform', r'^sh', 'U'),
    ('xform', r'^ch', 'I'),
    ('xform', r'^zh', 'V'),
    ('xform', r'uo$', 'O'),
    ('xform', r'ie$', 'P'),
    ('xform', r'i?ong$', 'S'),
    ('xform', r'ing$|uai$', 'K'),
    ('xform', r'(.)ai$', r'\1D'),
    ('xform', r'(.)en$', r'\1F'),
    ('xform', r'(.)eng$', r'\1G'),
    ('xform', r'[iu]ang$', 'L'),
    ('xform', r'(.)ang$', r'\1H'),
    ('xform', r'ian$', 'M'),
    ('xform', r'(.)an$', r'\1J'),
    ('xform', r'(.)ou$', r'\1Z'),
    ('xform', r'[iu]a$', 'X'),
    ('xform', r'iao$', 'N'),
    ('xform', r'(.)ao$', r'\1C'),
    ('xform', r'ui$', 'V'),
    ('xform', r'in$', 'B'),
    ('xlit', 'QWRTYUIOPSDFGHJKLZXCVBNM', 'qwrtyuiopsdfghjklzxcvbnm'),
]


def apply_rime_algebra(syllable):
    """Return the set of spellings Rime's flypy speller accepts for a syllable."""
    forms = {syllable}
    for op, pat, rep in RIME_ALGEBRA:
        if op == 'erase':
            forms = {f for f in forms if not re.search(pat, f)}
        elif op == 'derive':
            new = set(forms)
            for f in forms:
                if re.search(pat, f):
                    new.add(re.sub(pat, rep, f, count=1))
            forms = new
        elif op == 'xform':
            forms = {re.sub(pat, rep, f, count=1) for f in forms}
        elif op == 'xlit':
            src, dst = pat, rep
            table = str.maketrans(src, dst)
            forms = {f.translate(table) for f in forms}
    return forms


if __name__ == '__main__':
    import sys
    for s in sys.argv[1:]:
        print(s, '->', code_of(s), decompose(s), sorted(apply_rime_algebra(normalize_pinyin(s))))
