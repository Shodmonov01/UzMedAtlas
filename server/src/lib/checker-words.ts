/** Symptom words for the languages the specialties' own `keywords` (Russian and English) leave out: Uzbek, Kazakh,
 *  Turkish, German and Chinese. Written as normalizeText leaves them (small letters, no accents or apostrophes:
 *  "koʻkrak" is "kokrak", "göğüs" is "gogus"). A word counts at the start of a word, so stems cover the endings;
 *  Chinese has no spaces, so its words count anywhere. */
export const SYMPTOM_WORDS: Record<string, string[]> = {
  cardiology: [
    "yurak", "yurag", "kokrak", "kokrag", "qon bosim", "nafas qis",
    "жүрек", "жүрег", "кеуде", "қан қысым", "қысымым", "ентіг",
    "kalp", "kalb", "gogus", "gogs", "tansiyon", "carpinti", "nefes dar",
    "herz", "brustschmerz", "schmerzen in der brust", "bluthochdruck", "blutdruck", "atemnot",
    "心脏", "胸痛", "胸口", "胸闷", "心慌", "心悸", "血压",
  ],
  neurology: [
    "boshim", "bosh ogri", "bosh ayl", "migren", "uvish", "uyush", "tutqanoq", "xotira",
    "басым", "бас ауру", "бас айнал", "ұйып", "ұстама", "есте сақтау",
    "basim", "bas agri", "bas don", "uyusma", "uyusuyor", "nobet", "unutkan",
    "kopfschmerz", "kopfweh", "schwindel", "migrane", "taubheit", "krampfanf", "gedachtnis",
    "头痛", "头疼", "头晕", "眩晕", "偏头痛", "麻木", "癫痫", "记忆",
  ],
  orthopedics: [
    "tizza", "bogim", "belim", "umurtqa", "suyak", "yelka", "chanoq",
    "тізе", "буын", "белім", "омыртқа", "сүйек", "иығым", "жамбас",
    "dizim", "dizle", "dizde", "diz ", "eklem", "belim", "bel agri", "sirtim", "omurga", "kemik", "omuz", "kalca",
    "knie", "gelenk", "rucken", "wirbelsaule", "knochen", "schulter", "hufte", "huft",
    "膝", "关节", "腰痛", "腰疼", "背痛", "脊椎", "脊柱", "骨", "肩", "髋",
  ],
  ophthalmology: [
    "koz", "korish",
    "көз", "көру",
    "goz", "gorme", "katarakt",
    "auge", "sehe", "sehkraft", "sehstorung", "grauer star",
    "眼", "视力", "看不清", "白内障",
  ],
  dentistry: [
    "tishim", "tish ", "tishlar", "milkim", "milkl",
    "тіс", "қызыл иек",
    "dis ", "disim", "disler", "dis eti", "dis agri",
    "zahn", "karies",
    "牙", "种植牙",
  ],
  urology: [
    "buyrak", "buyrag", "siydik", "siyish", "prostata", "qovuq",
    "бүйрек", "бүйрег", "зәр", "қуық",
    "bobrek", "bobreg", "idrar", "prostat", "mesane",
    "niere", "harn", "wasserlassen", "blase",
    "肾", "尿", "前列腺", "膀胱",
  ],
  gynecology: [
    "hayz", "homilador", "bachadon", "tuxumdon", "ginekolog",
    "етеккір", "жүкті", "жатыр", "аналық без",
    "adet", "hamile", "gebeyim", "gebelik", "rahim", "yumurtalik", "jinekolog",
    "periode", "menstruation", "regelschmerz", "schwanger", "gebarmutter", "eierstock", "gynakolog", "frauenarzt",
    "月经", "痛经", "怀孕", "妊娠", "子宫", "卵巢", "妇科",
  ],
  pediatrics: [
    "bolam", "bola ", "chaqalo", "farzand", "qizim", "oglim",
    "балам", "бала ", "нәресте", "қызым", "ұлым",
    "cocug", "cocuk", "bebeg", "bebek", "kizim", "oglum",
    "kind", "saugling", "tochter", "sohn",
    "孩子", "宝宝", "婴儿", "儿童", "女儿", "儿子",
  ],
  surgery: [
    "operatsiya", "churra", "jarroh", "appenditsit",
    "жарық", "ота жаса",
    "ameliyat", "fitik", "cerrah", "apandisit",
    "operier", "leistenbruch", "chirurg", "blinddarm",
    "手术", "疝", "外科", "阑尾",
  ],
  oncology: [
    "saraton", "osma", "osim", "onkolog",
    "қатерлі", "обыр", "ісік",
    "kanser", "onkoloji",
    "krebs", "onkolog", "chemotherapie",
    "癌", "肿瘤", "化疗",
  ],
  gastroenterology: [
    "qorin", "qorn", "oshqozon", "ichak", "jigar", "ich ket", "qabziyat", "ich qot", "kongil ayn", "jigildon",
    "асқазан", "ішім", "ішек", "бауыр", "қыжыл", "жүрегім айн", "іш қат", "іш өт",
    "mide", "karin", "karnim", "bagirsak", "karaciger", "ishal", "kabiz", "reflu", "bulanti",
    "magen", "bauch", "darm", "leber", "durchfall", "verstopfung", "sodbrennen", "ubelkeit",
    "胃", "肚子", "腹", "肠", "肝", "便秘", "恶心", "烧心",
  ],
  diagnostics: [
    "tekshiruvdan", "analiz", "umumiy tekshir",
    "тексерілу", "талдау",
    "tetkik", "tahlil",
    "untersuchungen", "vorsorge", "blutwerte", "ultraschall", "rontgen",
    "体检", "检查身体", "化验", "核磁", "超声",
  ],
  rehabilitation: [
    "reabilitatsiya", "tiklanish", "insultdan keyin", "operatsiyadan keyin",
    "оңалту", "қалпына кел", "инсульттан кейін", "операциядан кейін",
    "rehabilitasyon", "fizik tedavi", "felc sonrasi", "ameliyat sonrasi", "ameliyattan sonra",
    "reha ", "physiotherap", "krankengymnastik", "nach schlaganfall", "nach operation", "nach der operation",
    "康复", "理疗", "中风后", "术后",
  ],
};

/** Signs that need urgent care, in the same languages, plus the common Russian and English wordings the keyword list
 *  in checker.ts misses. Kept broad on purpose: a needless warning costs less than a missed one. */
export const RED_FLAG_PATTERNS: Record<string, RegExp[]> = {
  chest: [
    /груд\p{L}* (очень |сильно )?бол|бол\p{L}* (в )?груд|одышк|трудно дышать|задыха/u,
    /chest (hurts|is tight|tightness|pressure)|pain in (my |the )?chest|(hard|trouble|difficulty) (to )?breath/u,
    /kokra[kg]\p{L}* (\p{L}+ )?(ogri|qis|siq)|nafas\p{L}* (\p{L}+ )?(qis|yetm|ololma|olish qiyin)/u,
    /кеуде\p{L}* (\p{L}+ )?(ауыр|қыс|шаныш)|(тыныс|дем)\p{L}* (\p{L}+ )?(ала алма|тарыл|жетпе)|ентіг/u,
    /gog(us|s)\p{L}* (\p{L}+ )?(agri|sikis|bask)|nefes\p{L}* (\p{L}+ )?(ala?m|dar|yetm)/u,
    /brustschmerz|schmerz\p{L}* in (der|meiner) brust|brust\p{L}* (schmerzt|tut)|druck (auf|in) der brust|atemnot|keine luft|kaum luft|nicht atmen|kurzatmig/u,
    /胸(口)?[很好]?(痛|疼|闷)|呼吸困难|喘不|无法呼吸|不能呼吸|气短/u,
  ],
  stroke: [
    /yuz\p{L}* (\p{L}+ )?qiysh|gapira olma|gapirolma|(bir|yarim) (tomon|tana)\p{L}* (\p{L}+ )?(uvish|uyush|ishlama|zaif)/u,
    /(бет|аузы)\p{L}* (\p{L}+ )?қиса|сөйлей алма|(бір|жарты) (жа[қғ]|дене)\p{L}* (\p{L}+ )?(ұйы|жансызда|әлсіз)/u,
    /yuz\p{L}* (\p{L}+ )?(kay|egil|felc)|konusam|(bir|sol|sag) taraf\p{L}* (\p{L}+ )?(uyus|gucsuz|tutm)/u,
    /gesicht\p{L}* (\p{L}+ )?(hang|schief)|nicht (mehr )?sprechen|halbseitig|einseitig\p{L}* (schwach|lahm|taub)|(eine|einer|linke|rechte) (seite|korperhalfte|korperseite) (\p{L}+ )?(taub|gelahmt|schwach)/u,
    /(脸|嘴)(歪|斜|部?下垂)|口角歪|说不出话|不能说话|(半身|一侧|单侧|半边).{0,4}(麻|无力|瘫)/u,
  ],
  bleeding: [
    /qon (\p{L}+ )?toxtama|(kuchli|kop) qon ket|qattiq qon/u,
    /қан (\p{L}+ )?тоқтама|(қатты|көп) қан кет/u,
    /kanama\p{L}* (\p{L}+ )?durm|(siddetli|asiri|cok|yogun) kan/u,
    /(starke|heftige|schwere)\p{L}* blutung|blutung\p{L}* (\p{L}+ )?(stopp|hort)|blutet? (stark|sehr)/u,
    /大量?出血|大出血|血(流)?不止|止不住血/u,
  ],
};
