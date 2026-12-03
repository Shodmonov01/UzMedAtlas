import { Bed } from "@phosphor-icons/react";
import { useLang } from "@/shared/i18n/lang";

/** Hotels near the clinics, at the foot of the catalog under the travel partners. No hotel has joined yet, so the block
 *  says the first ones are on the way; their cards will go in the same grid as the clinics once they do. */
export function HotelPartners() {
  const { t } = useLang();
  return (
    <div id="hotels" className="catalog-tourism catalog-hotels">
      <div className="catalog-tourism-head">
        <h3>{t({ ru: "Отели", uz: "Mehmonxonalar", en: "Hotels" })}</h3>
        <p>
          {t({
            ru: "Удобные места, где вы с близкими сможете остановиться на время лечения.",
            uz: "Davolanish davomida siz va yaqinlaringiz qulay turishingiz uchun joylar.",
            en: "Comfortable places for you and your family to stay during the treatment.",
          })}
        </p>
      </div>
      <div className="hotels-soon">
        <span className="hotels-soon-icon" aria-hidden="true">
          <Bed size={30} weight="duotone" />
        </span>
        <div className="hotels-soon-body">
          <p className="hotels-soon-title">
            <span className="hotels-soon-dot" aria-hidden="true" />
            {t({ ru: "Скоро", uz: "Tez orada", en: "Coming soon" })}
          </p>
          <p className="hotels-soon-text">
            {t({
              ru: "Сейчас мы выбираем первые отели. Скоро они появятся здесь.",
              uz: "Hozir birinchi mehmonxonalarni tanlayapmiz. Tez orada ular shu yerda paydo boʻladi.",
              en: "We are choosing the first hotels now. They will appear here soon.",
            })}
          </p>
        </div>
      </div>
    </div>
  );
}
