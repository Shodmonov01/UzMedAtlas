import {
  ArrowUpRight,
  Bank,
  Certificate,
  GlobeHemisphereEast,
  GraduationCap,
  Megaphone,
  Scales,
  SealCheck,
  type Icon as PhosphorIcon,
} from "@phosphor-icons/react";
import { useLang, type Text } from "@/shared/i18n/lang";

/** The association's site in the reader's language (its Uzbek version is at /oz/). */
const SITE: Record<"ru" | "uz" | "en", string> = {
  ru: "https://uztta.uz/",
  uz: "https://uztta.uz/oz/",
  en: "https://uztta.uz/en/",
};

/** What the association does for clinics, worded as on uztta.uz. */
const DIRECTIONS: { icon: PhosphorIcon; text: Text }[] = [
  { icon: Certificate, text: { ru: "Лицензирование и консалтинг", uz: "Litsenziyalash va konsalting", en: "Licensing and consulting" } },
  { icon: Scales, text: { ru: "Юридическая поддержка", uz: "Huquqiy yordam", en: "Legal support" } },
  { icon: SealCheck, text: { ru: "Аккредитация и стандарты качества", uz: "Akkreditatsiya va sifat standartlari", en: "Accreditation and quality standards" } },
  { icon: Bank, text: { ru: "Взаимодействие с госорганами", uz: "Davlat organlari bilan hamkorlik", en: "Government relations" } },
  { icon: GlobeHemisphereEast, text: { ru: "Международное сотрудничество", uz: "Xalqaro hamkorlik", en: "International cooperation" } },
  { icon: GraduationCap, text: { ru: "Образовательные программы", uz: "Taʼlim dasturlari", en: "Education programs" } },
  { icon: Megaphone, text: { ru: "Продвижение клиник", uz: "Klinikalarni ilgari surish", en: "Clinic promotion" } },
];

/** Home page, after the clinic catalog and before the team: who the Association of Medical Organizations of Uzbekistan is, what it does for clinics,
 *  and the way to its site (uztta.uz). No figures: the ones on uztta.uz change as members join. */
export function Association() {
  const { lang, t } = useLang();
  const visit = t({ ru: "Перейти на uztta.uz", uz: "uztta.uz saytiga oʻtish", en: "Visit uztta.uz" });
  return (
    <section id="association" className="assoc" aria-labelledby="assoc-title">
      <div className="wrap">
        <div className="assoc-panel">
          <div className="assoc-top">
            <div className="assoc-head">
              <p className="assoc-kicker">
                <img src="/brand/logo.svg?v=2" alt="" width={22} height={22} />
                {t({ ru: "Ассоциация медицинских организаций Узбекистана", uz: "Oʻzbekiston tibbiyot tashkilotlari assotsiatsiyasi", en: "Association of Medical Organizations of Uzbekistan" })}
              </p>
              <h2 id="assoc-title" className="section-title">
                {lang === "uz" ? (
                  <>
                    Oʻzbekiston tibbiyotining yagona <em>ovozi</em>
                  </>
                ) : lang === "en" ? (
                  <>
                    The united <em>voice</em> of Uzbek healthcare
                  </>
                ) : (
                  <>
                    Единый <em>голос</em> медицины Узбекистана
                  </>
                )}
              </h2>
            </div>
            <p className="assoc-lead">
              {t({
                ru: "Профессиональное объединение государственных и частных медицинских учреждений страны. Экспертная, правовая и международная поддержка клиник — от лицензии до аккредитации.",
                uz: "Mamlakatdagi davlat va xususiy tibbiyot muassasalarining kasbiy birlashmasi. Klinikalarga ekspert, huquqiy va xalqaro yordam — litsenziyadan akkreditatsiyagacha.",
                en: "A professional union of the country’s public and private medical institutions. Expert, legal and international support for clinics, from licensing to accreditation.",
              })}
            </p>
          </div>

          <ul className="assoc-grid" aria-label={t({ ru: "Направления ассоциации", uz: "Assotsiatsiya yoʻnalishlari", en: "What the association does" })}>
            {DIRECTIONS.map(({ icon: Glyph, text }, i) => (
              <li key={text.en} className="assoc-tile">
                <span className="assoc-tile-top">
                  <Glyph size={28} aria-hidden="true" />
                  <small>{String(i + 1).padStart(2, "0")}</small>
                </span>
                <span className="assoc-tile-text">{t(text)}</span>
              </li>
            ))}
            <li className="assoc-tile is-link">
              <a href={SITE[lang]} target="_blank" rel="noopener">
                <span className="assoc-tile-top">
                  <img src="/brand/logo.svg?v=2" alt="" width={28} height={28} />
                  <ArrowUpRight size={24} weight="bold" aria-hidden="true" />
                </span>
                <span className="assoc-tile-text">{visit}</span>
              </a>
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}
