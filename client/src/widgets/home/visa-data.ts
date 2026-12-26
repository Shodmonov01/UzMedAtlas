import { baseLang, type SiteLang, type Text } from "@/shared/i18n/lang";

/*
  Visa-free entry to Uzbekistan, from the team's infographic "Въезд в Узбекистан без визы" (MedGuide_viza_logo.png,
  dated 1 December 2026; sources: the Ministry of Foreign Affairs of Uzbekistan and consular offices).
  When the rules change, edit the lists here and VISA_UPDATED. The flags come from one sprite,
  public/images/flags.webp (12 columns x 8 rows of square flags from the MIT-licensed flag-icons set), drawn in
  FLAG_ORDER: a new country needs its flag added to the sprite and its code appended here.
*/

export const VISA_UPDATED: Text = { ru: "1 декабря 2026", uz: "2026-yil 1-dekabr", en: "1 December 2026" };

export const FLAG_ORDER = (
  "az ge am by kz md ru ua kg hk mo at ad be bg ba va gb hu de gr dk ie is es it cy lv lt li lu mt mc nl no pl pt ro sm rs sk " +
  "si fi fr hr me cz ch se ee au bn il id jo my mn nz ae sg tj tr kr jp ag ar bs bb bz br gt hn gd dm do ca cr cu mx ni pa us " +
  "sv vc kn lc tt cl jm cn bh qa kw om in vn"
).split(" ");
export const FLAG_COLUMNS = 12;
export const FLAG_ROWS = 8;

/** A country: its flag code, its name in the three site languages and other names people may type. */
export type VisaCountry = { code: string; name: Text; alt?: string };

const c = (code: string, en: string, ru: string, uz: string, alt?: string): VisaCountry => ({ code, name: { en, ru, uz }, alt });

/** A country's name in the reader's language; for the languages not written below, the browser's own list of names. */
export function countryName(lang: SiteLang, country: VisaCountry) {
  const base = baseLang(lang);
  if (base === lang) return country.name[base];
  try {
    return new Intl.DisplayNames([lang], { type: "region" }).of(country.code.toUpperCase()) || country.name.en;
  } catch {
    return country.name.en;
  }
}

export type VisaGroupId = "free" | "60" | "30" | "10";

export type VisaGroup = {
  id: VisaGroupId;
  /** Short words for the switch and the search result. */
  label: Text;
  note?: Text;
  regions: { title?: Text; countries: VisaCountry[] }[];
};

export const VISA_GROUPS: VisaGroup[] = [
  {
    id: "free",
    label: { ru: "Без ограничения срока", uz: "Muddat cheklanmagan", en: "No time limit" },
    regions: [
      {
        countries: [
          c("az", "Azerbaijan", "Азербайджан", "Ozarbayjon"),
          c("ge", "Georgia", "Грузия", "Gruziya", "sakartvelo"),
          c("am", "Armenia", "Армения", "Armaniston"),
          c("by", "Belarus", "Беларусь", "Belarus", "белоруссия belorussiya"),
          c("kz", "Kazakhstan", "Казахстан", "Qozogʻiston"),
          c("md", "Moldova", "Молдова", "Moldova", "молдавия"),
          c("ru", "Russia", "Россия", "Rossiya", "russian federation российская федерация"),
          c("ua", "Ukraine", "Украина", "Ukraina"),
        ],
      },
    ],
  },
  {
    id: "60",
    label: { ru: "До 60 дней", uz: "60 kungacha", en: "Up to 60 days" },
    regions: [{ countries: [c("kg", "Kyrgyzstan", "Киргизия", "Qirgʻiziston", "kyrgyz republic кыргызстан kirgiziya")] }],
  },
  {
    id: "30",
    label: { ru: "До 30 дней", uz: "30 kungacha", en: "Up to 30 days" },
    regions: [
      {
        title: { ru: "Европа", uz: "Yevropa", en: "Europe" },
        countries: [
          c("at", "Austria", "Австрия", "Avstriya"),
          c("ad", "Andorra", "Андорра", "Andorra"),
          c("be", "Belgium", "Бельгия", "Belgiya"),
          c("bg", "Bulgaria", "Болгария", "Bolgariya"),
          c("ba", "Bosnia and Herzegovina", "Босния и Герцеговина", "Bosniya va Gersegovina"),
          c("va", "Vatican City", "Ватикан", "Vatikan", "holy see"),
          c("gb", "United Kingdom", "Великобритания", "Buyuk Britaniya", "uk britain england scotland wales англия британия angliya"),
          c("hu", "Hungary", "Венгрия", "Vengriya"),
          c("de", "Germany", "Германия", "Germaniya", "deutschland"),
          c("gr", "Greece", "Греция", "Gretsiya"),
          c("dk", "Denmark", "Дания", "Daniya"),
          c("ie", "Ireland", "Ирландия", "Irlandiya"),
          c("is", "Iceland", "Исландия", "Islandiya"),
          c("es", "Spain", "Испания", "Ispaniya"),
          c("it", "Italy", "Италия", "Italiya"),
          c("cy", "Cyprus", "Кипр", "Kipr"),
          c("lv", "Latvia", "Латвия", "Latviya"),
          c("lt", "Lithuania", "Литва", "Litva"),
          c("li", "Liechtenstein", "Лихтенштейн", "Lixtenshteyn"),
          c("lu", "Luxembourg", "Люксембург", "Lyuksemburg"),
          c("mt", "Malta", "Мальта", "Malta"),
          c("mc", "Monaco", "Монако", "Monako"),
          c("nl", "Netherlands", "Нидерланды", "Niderlandiya", "holland голландия gollandiya"),
          c("no", "Norway", "Норвегия", "Norvegiya"),
          c("pl", "Poland", "Польша", "Polsha"),
          c("pt", "Portugal", "Португалия", "Portugaliya"),
          c("ro", "Romania", "Румыния", "Ruminiya"),
          c("sm", "San Marino", "Сан-Марино", "San-Marino"),
          c("rs", "Serbia", "Сербия", "Serbiya"),
          c("sk", "Slovakia", "Словакия", "Slovakiya"),
          c("si", "Slovenia", "Словения", "Sloveniya"),
          c("fi", "Finland", "Финляндия", "Finlandiya"),
          c("fr", "France", "Франция", "Fransiya"),
          c("hr", "Croatia", "Хорватия", "Xorvatiya"),
          c("me", "Montenegro", "Черногория", "Chernogoriya"),
          c("cz", "Czechia", "Чехия", "Chexiya", "czech republic"),
          c("ch", "Switzerland", "Швейцария", "Shveytsariya"),
          c("se", "Sweden", "Швеция", "Shvetsiya"),
          c("ee", "Estonia", "Эстония", "Estoniya"),
        ],
      },
      {
        title: { ru: "Азия и Океания", uz: "Osiyo va Okeaniya", en: "Asia and Oceania" },
        countries: [
          c("au", "Australia", "Австралия", "Avstraliya"),
          c("bn", "Brunei", "Бруней", "Bruney"),
          c("il", "Israel", "Израиль", "Isroil"),
          c("id", "Indonesia", "Индонезия", "Indoneziya"),
          c("jo", "Jordan", "Иордания", "Iordaniya"),
          c("my", "Malaysia", "Малайзия", "Malayziya"),
          c("mn", "Mongolia", "Монголия", "Mongoliya"),
          c("nz", "New Zealand", "Новая Зеландия", "Yangi Zelandiya"),
          c("ae", "United Arab Emirates", "ОАЭ", "BAA", "uae emirates эмираты объединенные арабские birlashgan arab amirliklari"),
          c("sg", "Singapore", "Сингапур", "Singapur"),
          c("tj", "Tajikistan", "Таджикистан", "Tojikiston"),
          c("tr", "Türkiye", "Турция", "Turkiya", "turkey"),
          c("kr", "South Korea", "Южная Корея", "Janubiy Koreya", "korea republic of korea корея koreya"),
          c("jp", "Japan", "Япония", "Yaponiya"),
        ],
      },
      {
        title: { ru: "Америка", uz: "Amerika", en: "Americas" },
        countries: [
          c("ag", "Antigua and Barbuda", "Антигуа и Барбуда", "Antigua va Barbuda"),
          c("ar", "Argentina", "Аргентина", "Argentina"),
          c("bs", "Bahamas", "Багамы", "Bagama orollari"),
          c("bb", "Barbados", "Барбадос", "Barbados"),
          c("bz", "Belize", "Белиз", "Beliz"),
          c("br", "Brazil", "Бразилия", "Braziliya"),
          c("gt", "Guatemala", "Гватемала", "Gvatemala"),
          c("hn", "Honduras", "Гондурас", "Gonduras"),
          c("gd", "Grenada", "Гренада", "Grenada"),
          c("dm", "Dominica", "Доминика", "Dominika"),
          c("do", "Dominican Republic", "Доминиканская Республика", "Dominikan Respublikasi"),
          c("ca", "Canada", "Канада", "Kanada"),
          c("cr", "Costa Rica", "Коста-Рика", "Kosta-Rika"),
          c("cu", "Cuba", "Куба", "Kuba"),
          c("mx", "Mexico", "Мексика", "Meksika"),
          c("ni", "Nicaragua", "Никарагуа", "Nikaragua"),
          c("pa", "Panama", "Панама", "Panama"),
          c("us", "United States", "США", "AQSh", "usa america united states of america соединенные штаты америка amerika qoshma shtatlari"),
          c("sv", "El Salvador", "Сальвадор", "Salvador"),
          c("vc", "Saint Vincent and the Grenadines", "Сент-Винсент и Гренадины", "Sent-Vinsent va Grenadin orollari"),
          c("kn", "Saint Kitts and Nevis", "Сент-Китс и Невис", "Sent-Kits va Nevis"),
          c("lc", "Saint Lucia", "Сент-Люсия", "Sent-Lyusiya"),
          c("tt", "Trinidad and Tobago", "Тринидад и Тобаго", "Trinidad va Tobago"),
          c("cl", "Chile", "Чили", "Chili"),
          c("jm", "Jamaica", "Ямайка", "Yamayka"),
        ],
      },
    ],
  },
  {
    id: "10",
    label: { ru: "До 10 дней", uz: "10 kungacha", en: "Up to 10 days" },
    note: { ru: "Специальные административные районы КНР", uz: "XXRning maxsus maʼmuriy hududlari", en: "Special administrative regions of China" },
    regions: [
      {
        countries: [
          c("hk", "Hong Kong (SAR)", "Гонконг (САР)", "Gonkong (MMH)", "hongkong сянган"),
          c("mo", "Macao (SAR)", "Макао (САР)", "Makao (MMH)", "macau аомынь"),
        ],
      },
    ],
  },
];

/** Entry on special conditions: up to 30 days unless said otherwise. */
export type VisaSpecial = { key: string; countries: VisaCountry[]; title?: Text; icon?: "child"; days: Text; text: Text };

const UP_TO_30: Text = { ru: "до 30 дней", uz: "30 kungacha", en: "up to 30 days" };

export const VISA_SPECIAL: VisaSpecial[] = [
  {
    key: "cn",
    countries: [c("cn", "China", "Китай", "Xitoy", "prc peoples republic of china кнр xxr")],
    days: UP_TO_30,
    text: {
      ru: "До 30 дней за поездку и до 90 дней суммарно за любой 180-дневный период.",
      uz: "Har bir safarda 30 kungacha va har qanday 180 kunlik davrda jami 90 kungacha.",
      en: "Up to 30 days per trip and up to 90 days in total in any 180-day period.",
    },
  },
  {
    key: "gulf",
    countries: [
      c("bh", "Bahrain", "Бахрейн", "Bahrayn"),
      c("qa", "Qatar", "Катар", "Qatar"),
      c("kw", "Kuwait", "Кувейт", "Quvayt"),
      c("om", "Oman", "Оман", "Ummon"),
    ],
    days: UP_TO_30,
    text: {
      ru: "Требуется авиабилет обратно в свою страну или в третью страну.",
      uz: "Oʻz mamlakatingizga yoki uchinchi davlatga qaytish aviachiptasi talab qilinadi.",
      en: "A plane ticket back to your own country or on to a third country is required.",
    },
  },
  {
    key: "in",
    countries: [c("in", "India", "Индия", "Hindiston")],
    days: UP_TO_30,
    text: {
      ru: "Действующая многократная деловая или туристическая виза одной из стран по списку МИД и авиабилет в свою или третью страну.",
      uz: "TIV roʻyxatidagi davlatlardan birining amaldagi koʻp martalik biznes yoki turistik vizasi hamda oʻz yoki uchinchi davlatga aviachipta.",
      en: "A valid multiple-entry business or tourist visa of one of the countries on the Foreign Ministry’s list, and a plane ticket to your own or a third country.",
    },
  },
  {
    key: "vn",
    countries: [c("vn", "Vietnam", "Вьетнам", "Vyetnam", "viet nam")],
    days: UP_TO_30,
    text: {
      ru: "Для туристических поездок граждан в возрасте от 55 лет.",
      uz: "55 yosh va undan katta fuqarolarning turistik safarlari uchun.",
      en: "For tourist trips by citizens aged 55 and over.",
    },
  },
  {
    key: "uae-residents",
    countries: [],
    title: { ru: "Иностранные резиденты ОАЭ", uz: "BAA rezidenti boʻlgan chet elliklar", en: "Foreign residents of the UAE" },
    days: UP_TO_30,
    text: {
      ru: "Оригинал резидентской визы ОАЭ со сроком действия от 90 дней и национальный паспорт со сроком действия от 180 дней.",
      uz: "Kamida 90 kun amal qiladigan BAA rezident vizasining asl nusxasi va kamida 180 kun amal qiladigan milliy pasport.",
      en: "The original UAE residence visa valid for at least 90 days and a national passport valid for at least 180 days.",
    },
  },
  {
    key: "children",
    countries: [],
    icon: "child",
    title: { ru: "Дети до 16 лет", uz: "16 yoshgacha bolalar", en: "Children under 16" },
    days: { ru: "до 90 дней", uz: "90 kungacha", en: "up to 90 days" },
    text: {
      ru: "С биометрическим проездным документом и законным представителем, в пределах срока действия визы сопровождающего.",
      uz: "Biometrik yoʻl hujjati va qonuniy vakil bilan, kuzatib boruvchining vizasi amal qilish muddati doirasida.",
      en: "With a biometric travel document and a legal guardian, within the validity of the accompanying adult’s visa.",
    },
  },
];

/** Lower case, no apostrophes or accents, ё as е: "Oʻzbek", "O'zbek" and "ozbek" all match. */
export function normalizeName(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u02bb\u02bc\u0027`\u2018\u2019\u02b9]/g, "")
    .replace(/ё/g, "е")
    .replace(/[-–—]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
