# -*- coding: utf-8 -*-
"""Curated (pinyin, char) candidates for the Xiaohe vector suite.

Pinyin uses standard full-pinyin spelling; ü is written ü in nü/lü/lüe/nüe.
Every pair is machine-verified by build_vectors.py against:
  * pypinyin readings
  * 小鹤音形 10.9c official code table (音码 prefix)
  * xhup-lookup / rime-fast-xhup 2026-01 table (音码)
"""

CANDIDATES = [
    # ---- a ----
    ("ta", "他"), ("da", "大"), ("ma", "妈"), ("sha", "沙"), ("cha", "查"),
    ("fa", "法"), ("na", "那"), ("za", "杂"), ("ba", "八"), ("ka", "卡"),
    # ---- o ----
    ("bo", "波"), ("po", "婆"), ("mo", "摸"), ("fo", "佛"), ("wo", "我"),
    ("po", "破"), ("mo", "磨"),
    # ---- e ----
    ("ge", "歌"), ("he", "河"), ("che", "车"), ("de", "的"), ("te", "特"),
    ("le", "乐"), ("se", "色"), ("re", "热"), ("ye", "也"), ("ye", "夜"),
    # ---- i ----
    ("ni", "你"), ("bi", "比"), ("mi", "米"), ("di", "低"), ("ti", "提"),
    ("li", "里"), ("qi", "七"), ("xi", "西"), ("ji", "鸡"), ("zhi", "知"),
    ("chi", "吃"), ("shi", "是"), ("ri", "日"), ("zi", "字"), ("ci", "词"),
    ("si", "思"), ("yi", "一"),
    # ---- u ----
    ("bu", "不"), ("du", "读"), ("gu", "古"), ("ku", "哭"), ("lu", "路"),
    ("mu", "母"), ("pu", "普"), ("shu", "书"), ("zhu", "住"), ("chu", "出"),
    ("wu", "五"), ("wu", "无"), ("yu", "鱼"), ("fu", "父"), ("ru", "如"),
    ("zu", "足"),
    # ---- ü (written ü/v after n/l; written u after j/q/x/y) ----
    ("nü", "女"), ("lü", "绿"), ("lü", "旅"), ("ju", "居"), ("qu", "去"),
    ("xu", "需"), ("ju", "句"), ("yu", "雨"), ("yu", "与"), ("yu", "玉"),
    ("yu", "语"),
    # ---- ai ----
    ("lai", "来"), ("hai", "海"), ("bai", "白"), ("kai", "开"), ("zai", "在"),
    ("tai", "太"), ("mai", "买"), ("cai", "菜"), ("wai", "外"),
    # ---- ei ----
    ("bei", "北"), ("fei", "飞"), ("hei", "黑"), ("lei", "累"), ("gei", "给"),
    ("wei", "为"), ("mei", "美"), ("pei", "陪"),
    # ---- ui ----
    ("shui", "水"), ("dui", "对"), ("hui", "会"), ("hui", "回"), ("gui", "贵"),
    ("zhui", "追"), ("chui", "吹"), ("sui", "岁"), ("zui", "最"), ("cui", "催"),
    ("tui", "推"), ("kui", "亏"), ("rui", "瑞"),
    # ---- ao ----
    ("hao", "好"), ("gao", "高"), ("dao", "到"), ("lao", "老"), ("shao", "少"),
    ("chao", "朝"), ("zhao", "找"), ("yao", "要"), ("bao", "包"), ("mao", "毛"),
    ("zao", "早"), ("cao", "草"), ("sao", "扫"), ("rao", "绕"),
    # ---- ou ----
    ("you", "有"), ("you", "又"), ("you", "由"), ("shou", "手"), ("zou", "走"),
    ("zhou", "周"), ("chou", "抽"), ("tou", "头"), ("kou", "口"), ("lou", "楼"),
    ("rou", "肉"), ("sou", "搜"), ("gou", "够"), ("hou", "后"),
    # ---- iu ----
    ("qiu", "秋"), ("liu", "六"), ("jiu", "九"), ("niu", "牛"), ("diu", "丢"),
    ("xiu", "秀"),
    # ---- ie ----
    ("jie", "姐"), ("bie", "别"), ("tie", "铁"), ("xie", "写"), ("xie", "谢"),
    ("qie", "切"), ("lie", "列"), ("mie", "灭"), ("nie", "捏"),
    # ---- üe ----
    ("yue", "月"), ("xue", "学"), ("jue", "决"), ("que", "缺"), ("xue", "雪"),
    ("lüe", "略"), ("nüe", "虐"), ("yue", "约"), ("yue", "越"), ("que", "却"),
    ("xue", "靴"),
    # ---- an ----
    ("kan", "看"), ("shan", "山"), ("zhan", "战"), ("ran", "然"), ("gan", "干"),
    ("san", "三"), ("dan", "但"), ("tan", "谈"), ("ban", "半"), ("pan", "盘"),
    ("man", "满"), ("lan", "蓝"), ("han", "汉"), ("zan", "赞"), ("yan", "眼"),
    ("wan", "万"),
    # ---- en ----
    ("ren", "人"), ("men", "门"), ("ben", "本"), ("zhen", "真"), ("chen", "陈"),
    ("shen", "深"), ("fen", "分"), ("hen", "很"), ("ken", "肯"), ("gen", "根"),
    ("sen", "森"), ("wen", "文"), ("wen", "问"), ("nen", "嫩"), ("chen", "晨"),
    # ---- in ----
    ("xin", "心"), ("jin", "金"), ("lin", "林"), ("min", "民"), ("yin", "音"),
    ("yin", "银"), ("xin", "新"), ("jin", "进"), ("qin", "亲"), ("pin", "品"),
    ("nin", "您"), ("pin", "贫"),
    # ---- un / ün ----
    ("yun", "云"), ("yun", "运"), ("jun", "军"), ("chun", "春"), ("qun", "群"),
    ("xun", "训"), ("gun", "滚"), ("lun", "论"), ("cun", "村"), ("shun", "顺"),
    ("run", "润"), ("zun", "尊"), ("hun", "混"), ("kun", "困"), ("sun", "孙"),
    ("zhun", "准"), ("chun", "纯"),
    # ---- ang ----
    ("shang", "上"), ("zhang", "张"), ("fang", "方"), ("chang", "长"), ("mang", "忙"),
    ("dang", "当"), ("pang", "旁"), ("fang", "房"), ("gang", "港"), ("kang", "康"),
    ("hang", "航"), ("rang", "让"), ("zang", "脏"), ("cang", "藏"), ("sang", "桑"),
    ("wang", "王"), ("yang", "样"), ("bang", "帮"), ("tang", "糖"), ("lang", "狼"),
    ("chang", "唱"),
    # ---- eng ----
    ("geng", "更"), ("leng", "冷"), ("feng", "风"), ("deng", "等"), ("deng", "灯"),
    ("cheng", "成"), ("sheng", "生"), ("sheng", "声"), ("peng", "鹏"), ("neng", "能"),
    ("zeng", "曾"), ("ceng", "层"), ("seng", "僧"), ("reng", "仍"), ("teng", "疼"),
    ("weng", "翁"),
    # ---- ing ----
    ("ming", "明"), ("xing", "星"), ("ting", "听"), ("jing", "京"), ("qing", "青"),
    ("ying", "英"), ("ying", "赢"), ("ying", "硬"), ("ying", "影"), ("ying", "迎"),
    ("ping", "平"), ("ding", "定"), ("ling", "领"), ("ning", "宁"), ("bing", "冰"),
    ("bing", "病"), ("qing", "轻"), ("jing", "静"),
    # ---- ong / iong ----
    ("zhong", "中"), ("dong", "东"), ("hong", "红"), ("kong", "空"), ("song", "松"),
    ("long", "龙"), ("gong", "工"), ("yong", "用"), ("yong", "永"), ("yong", "勇"),
    ("tong", "同"), ("song", "送"), ("dong", "冬"), ("nong", "农"), ("zong", "宗"),
    ("cong", "聪"), ("rong", "荣"), ("chong", "虫"), ("chong", "冲"), ("xiong", "兄"),
    ("qiong", "穷"), ("xiong", "熊"), ("jiong", "窘"), ("xiong", "胸"), ("xiong", "凶"),
    ("yong", "涌"), ("yong", "泳"), ("jiong", "炯"), ("qiong", "琼"), ("xiong", "雄"),
    # ---- ia ----
    ("jia", "家"), ("xia", "下"), ("xia", "夏"), ("lia", "俩"), ("xia", "虾"),
    ("jia", "假"), ("qia", "恰"), ("ya", "压"), ("ya", "牙"), ("ya", "鸭"),
    # ---- ua ----
    ("hua", "花"), ("hua", "话"), ("gua", "瓜"), ("zhua", "抓"), ("shua", "刷"),
    ("hua", "华"), ("gua", "挂"), ("wa", "挖"), ("wa", "蛙"), ("wa", "娃"),
    # ---- uo ----
    ("duo", "多"), ("guo", "国"), ("huo", "火"), ("shuo", "说"), ("zhuo", "桌"),
    ("cuo", "错"), ("zuo", "做"), ("luo", "落"), ("luo", "罗"), ("guo", "过"),
    ("zuo", "左"), ("tuo", "脱"), ("kuo", "括"), ("wo", "握"), ("wo", "窝"),
    ("wo", "卧"), ("wo", "沃"),
    # ---- uai ----
    ("kuai", "快"), ("huai", "坏"), ("huai", "怀"), ("shuai", "帅"), ("guai", "怪"),
    ("zhuai", "拽"), ("shuai", "甩"), ("wai", "歪"),
    # ---- uan / üan ----
    ("guan", "关"), ("huan", "还"), ("chuan", "船"), ("zhuan", "转"), ("duan", "段"),
    ("luan", "乱"), ("duan", "短"), ("nuan", "暖"), ("suan", "算"), ("chuan", "穿"),
    ("ruan", "软"), ("kuan", "宽"), ("huan", "欢"), ("yuan", "远"), ("yuan", "元"),
    ("quan", "全"), ("juan", "卷"), ("xuan", "选"), ("wan", "完"), ("wan", "晚"),
    ("wan", "湾"), ("yuan", "园"), ("yuan", "员"), ("yuan", "圆"), ("yuan", "愿"),
    ("quan", "泉"), ("quan", "权"), ("quan", "劝"),
    # ---- iao ----
    ("niao", "鸟"), ("xiao", "小"), ("jiao", "叫"), ("qiao", "桥"), ("diao", "掉"),
    ("tiao", "条"), ("xiao", "笑"), ("miao", "苗"), ("miao", "秒"), ("liao", "料"),
    ("jiao", "交"), ("qiao", "巧"), ("biao", "标"), ("biao", "表"), ("piao", "票"),
    ("miao", "庙"),
    # ---- ian ----
    ("tian", "天"), ("jian", "见"), ("nian", "年"), ("dian", "点"), ("bian", "变"),
    ("xian", "先"), ("qian", "千"), ("mian", "面"), ("pian", "片"), ("dian", "电"),
    ("lian", "连"), ("bian", "边"), ("qian", "钱"), ("xian", "线"), ("jian", "建"),
    ("dian", "店"), ("tian", "甜"), ("yan", "严"), ("yan", "言"), ("yan", "烟"),
    ("nian", "念"), ("lian", "脸"),
    # ---- iang ----
    ("liang", "两"), ("xiang", "想"), ("jiang", "江"), ("qiang", "强"), ("niang", "娘"),
    ("liang", "亮"), ("xiang", "向"), ("jiang", "将"), ("qiang", "枪"), ("qiang", "墙"),
    ("jiang", "奖"), ("xiang", "香"), ("xiang", "乡"), ("liang", "良"), ("liang", "量"),
    ("yang", "羊"), ("yang", "阳"), ("yang", "央"),
    # ---- uang ----
    ("guang", "光"), ("huang", "黄"), ("chuang", "床"), ("zhuang", "装"), ("shuang", "双"),
    ("chuang", "窗"), ("guang", "广"), ("kuang", "矿"), ("kuang", "狂"), ("zhuang", "壮"),
    ("chuang", "创"), ("shuang", "爽"), ("kuang", "况"), ("huang", "皇"), ("wang", "网"),
    ("wang", "往"), ("wang", "望"), ("wang", "忘"),
    # ---- er ----
    ("er", "儿"), ("er", "而"), ("er", "耳"), ("er", "二"), ("er", "尔"), ("er", "洱"),
    # ---- edge / interjection / marginal syllables ----
    ("yo", "哟"), ("yo", "唷"), ("lo", "咯"), ("heng", "哼"),
    # ---- zero initials (also represented in zeroInitials) ----
    ("a", "啊"), ("a", "阿"), ("o", "哦"), ("o", "噢"), ("e", "鹅"), ("e", "饿"),
    ("ai", "爱"), ("ai", "哀"), ("ei", "诶"), ("ao", "奥"), ("ao", "熬"),
    ("ou", "欧"), ("ou", "偶"), ("an", "安"), ("an", "按"), ("en", "恩"), ("en", "嗯"),
    ("ang", "昂"), ("ang", "盎"), ("eng", "鞥"),
]
