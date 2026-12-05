import { useRef } from "react";
import { Link } from "@tanstack/react-router";
import { glideTo } from "@/shared/lib/gsap";
import { ArrowIcon } from "@/shared/ui/ArrowIcon";
import { useLang } from "@/shared/i18n/lang";

/** Site footer on white: the brand with a way back to the top, then the mission, two link columns and the
 *  invitation for clinics on one row (rising in the first time they scroll into view), and the fine print.
 *  Link hovers only darken the text. */
export function Footer() {
  const root = useRef<HTMLElement>(null);
  const { t } = useLang();
  const brand = t({ ru: "Ассоциация медицинских организаций", uz: "Tibbiyot tashkilotlari assotsiatsiyasi", en: "Association of Medical Organizations" });

  return (
    <footer ref={root} className="site-footer">
      <div className="site-footer-inner">
        <div className="site-footer-top">
          <Link to="/" className="site-footer-brand">
            <img src="/brand/logo.svg?v=2" alt="" width={44} height={44} />
            <span>
              <strong>{t({ ru: "Ассоциация", uz: "Tibbiyot tashkilotlari", en: "Association" })}</strong>
              <span>{t({ ru: "медицинских организаций", uz: "assotsiatsiyasi", en: "of Medical Organizations" })}</span>
            </span>
          </Link>
          <button type="button" className="site-footer-up" onClick={() => glideTo(0)}>
            {t({ ru: "Наверх", uz: "Yuqoriga", en: "Back to top" })}
            <span>
              <ArrowIcon />
            </span>
          </button>
        </div>

        <div className="site-footer-grid">
          <p className="site-footer-about">
            {t({
              ru: "Медицинский туризм в Узбекистане — просто: помогаем сориентироваться среди частных клиник страны и выбрать подходящее лечение.",
              uz: "Oʻzbekistonda tibbiy turizm — oson: mamlakatning xususiy klinikalari orasida yoʻl topishga va mos davolanishni tanlashga yordam beramiz.",
              en: "Medical tourism in Uzbekistan made simple: we help you find your way among the country's private clinics and choose the right course of treatment.",
            })}
          </p>

          <nav className="site-footer-col" aria-label={t({ ru: "Пациентам", uz: "Bemorlarga", en: "For patients" })}>
            <p>{t({ ru: "Пациентам", uz: "Bemorlarga", en: "For patients" })}</p>
            <a href="/#medtourism">{t({ ru: "Медицинский туризм", uz: "Tibbiy turizm", en: "Medical tourism" })}</a>
            <a href="/#catalog">{t({ ru: "Каталог клиник", uz: "Klinikalar katalogi", en: "Clinic catalog" })}</a>
            <Link to="/checker">{t({ ru: "Подобрать направление", uz: "Yoʻnalish tanlash", en: "Find a specialty" })}</Link>
          </nav>

          <nav className="site-footer-col" aria-label={t({ ru: "Клиникам", uz: "Klinikalarga", en: "For clinics" })}>
            <p>{t({ ru: "Клиникам", uz: "Klinikalarga", en: "For clinics" })}</p>
            {/* Not links for now: the clinic and moderator accounts stay closed to the public until clinics are invited. */}
            <span aria-disabled="true">{t({ ru: "Личный кабинет", uz: "Shaxsiy kabinet", en: "Clinic account" })}</span>
            <span aria-disabled="true">{t({ ru: "Кабинет модератора", uz: "Moderator kabineti", en: "Moderator account" })}</span>
          </nav>

          <div className="site-footer-cta">
            <p className="site-footer-cta-title">{t({ ru: "Вы представляете клинику?", uz: "Siz klinika vakilimisiz?", en: "Do you represent a clinic?" })}</p>
            <p>{t({ ru: "Разместите клинику в каталоге и получайте заявки от пациентов.", uz: "Klinikangizni katalogga joylang va bemorlardan arizalar oling.", en: "List your clinic in the catalog and receive requests from patients." })}</p>
            {/* Not a link for now either, like the two accounts beside it. */}
            <span className="pill-btn is-brand" aria-disabled="true">
              {t({ ru: "Подключить клинику", uz: "Klinikani ulash", en: "Add your clinic" })}
              <span className="pill-btn-icon">
                <ArrowIcon />
              </span>
            </span>
          </div>
        </div>

        <div className="site-footer-bottom">
          <span>© {new Date().getFullYear()} {brand}</span>
          <span>{t({ ru: "Health Checker помогает с выбором направления и не ставит диагноз.", uz: "Health Checker yoʻnalish tanlashga yordam beradi va tashxis qoʻymaydi.", en: "Health Checker helps choose a specialty and does not make a diagnosis." })}</span>
        </div>
      </div>
    </footer>
  );
}
