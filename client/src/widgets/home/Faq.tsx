import { useId, useState, type MouseEvent } from "react";
import { Plus } from "@phosphor-icons/react";
import { glideTo } from "@/shared/lib/gsap";
import { ArrowIcon } from "@/shared/ui/ArrowIcon";
import { useLang, type Text } from "@/shared/i18n/lang";

/** The questions a patient asks before choosing a clinic. Every answer describes what the site itself does; the visa
 *  answer points to the official portal instead of quoting rules that change. */
const QUESTIONS: { q: Text; a: Text }[] = [
  {
    q: { ru: "Как выбрать клинику?", uz: "Klinikani qanday tanlash mumkin?", en: "How do I choose a clinic?" },
    a: {
      ru: "Ищите в каталоге по направлению, городу, языку и времени ответа. Понравившиеся клиники сохраняйте сердечком и сравнивайте до трёх рядом. Не знаете, к какому врачу идти? Health Checker подскажет направление по вашим симптомам.",
      uz: "Katalogda yoʻnalish, shahar, til va javob vaqti boʻyicha qidiring. Yoqqan klinikalarni yurakcha bilan saqlang va uchtagacha yonma-yon solishtiring. Qaysi shifokorga borishni bilmasangiz, Health Checker belgilaringizga qarab yoʻnalishni taklif qiladi.",
      en: "Search the catalog by specialty, city, language or reply time. Save the clinics you like with the heart and compare up to three side by side. Not sure which doctor you need? Health Checker suggests a specialty from your symptoms.",
    },
  },
  {
    q: { ru: "Как связаться с клиникой?", uz: "Klinika bilan qanday bogʻlanaman?", en: "How do I contact a clinic?" },
    a: {
      ru: "Откройте страницу клиники и нажмите «Отправить заявку». Опишите, что вам нужно и как с вами связаться: заявка уходит в клинику, и она отвечает вам в WhatsApp, Telegram, по телефону или по почте.",
      uz: "Klinika sahifasini oching va «Soʻrov yuborish» tugmasini bosing. Sizga nima kerakligini va qanday bogʻlanish mumkinligini yozing: soʻrov klinikaga boradi va klinika sizga WhatsApp, Telegram, telefon yoki email orqali javob beradi.",
      en: "Open the clinic's page and press “Send a request”. Say what you need and how to reach you: the request goes to the clinic, and it gets back to you on WhatsApp, Telegram, by phone or by email.",
    },
  },
  {
    q: { ru: "Как быстро отвечают клиники?", uz: "Klinikalar qanchalik tez javob beradi?", en: "How quickly do clinics reply?" },
    a: {
      ru: "У каждой клиники на карточке и на странице указано обычное время ответа, например «Ответ ~12 ч». В каталоге можно оставить только клиники, которые отвечают быстрее.",
      uz: "Har bir klinikaning kartochkasi va sahifasida odatdagi javob vaqti koʻrsatilgan, masalan «Javob ~12 soat». Katalogda faqat tezroq javob beradigan klinikalarni qoldirish mumkin.",
      en: "Each clinic shows its usual reply time on its card and its page, for example “Reply ~12 h”. In the catalog you can keep only the clinics that reply faster.",
    },
  },
  {
    q: { ru: "Говорят ли в клинике на моём языке?", uz: "Klinikada mening tilimda gaplashishadimi?", en: "Will the clinic speak my language?" },
    a: {
      ru: "У каждой клиники указаны языки, на которых говорят сотрудники: например, русский, узбекский, английский или турецкий. В каталоге можно оставить только клиники, говорящие на вашем языке.",
      uz: "Har bir klinikada xodimlar gaplashadigan tillar koʻrsatilgan: masalan, rus, oʻzbek, ingliz yoki turk tili. Katalogda faqat sizning tilingizda gaplashadigan klinikalarni qoldirish mumkin.",
      en: "Every clinic lists the languages its staff speak, such as Russian, Uzbek, English or Turkish. In the catalog you can keep only the clinics that speak your language.",
    },
  },
  {
    q: { ru: "Клиники проверены?", uz: "Klinikalar tekshirilganmi?", en: "Are the clinics checked?" },
    a: {
      ru: "Прежде чем клиника появится в каталоге, её страницу проверяют модераторы Ассоциации медицинских организаций. На странице клиники видны и сертификаты, которые она предоставила.",
      uz: "Klinika katalogda paydo boʻlishidan oldin uning sahifasini Tibbiyot tashkilotlari assotsiatsiyasi moderatorlari tekshiradi. Klinika sahifasida u taqdim etgan sertifikatlar ham koʻrinadi.",
      en: "Before a clinic appears in the catalog, its page is reviewed by the moderators of the Association of Medical Organizations. The clinic's page also shows the certificates it has provided.",
    },
  },
  {
    q: { ru: "Нужна ли виза для поездки в Узбекистан?", uz: "Oʻzbekistonga kelish uchun viza kerakmi?", en: "Do I need a visa to come to Uzbekistan?" },
    a: {
      ru: "Зависит от гражданства: граждане многих стран въезжают в Узбекистан без визы, остальные могут оформить электронную визу онлайн. Перед поездкой проверьте актуальные правила на официальном портале e-visa.gov.uz.",
      uz: "Bu fuqaroligingizga bogʻliq: koʻplab davlatlar fuqarolari Oʻzbekistonga vizasiz kiradi, boshqalar elektron vizani onlayn rasmiylashtirishi mumkin. Safardan oldin amaldagi qoidalarni rasmiy e-visa.gov.uz portalida tekshiring.",
      en: "It depends on your citizenship: citizens of many countries can enter Uzbekistan without a visa, others can apply for an e-visa online. Check the current rules on the official portal e-visa.gov.uz before you travel.",
    },
  },
  {
    q: { ru: "Помогут ли с самой поездкой?", uz: "Safarni tashkil qilishda yordam berishadimi?", en: "Can someone help with the trip itself?" },
    a: {
      ru: "Да. Под клиниками в каталоге есть партнёры по туризму — компании, которые организуют визу, перелёт, отель и трансферы вокруг вашего лечения.",
      uz: "Ha. Katalogda klinikalardan keyin sayohat hamkorlari bor: ular davolanishingiz atrofida viza, parvoz, mehmonxona va transferni tashkil qiladi.",
      en: "Yes. Below the clinics, the catalog lists travel partners: companies that arrange visas, flights, hotels and transfers around your treatment.",
    },
  },
  {
    q: { ru: "Сколько стоит лечение?", uz: "Davolanish qancha turadi?", en: "How much does treatment cost?" },
    a: {
      ru: "Зависит от клиники и вашего случая. Если клиника указала цены, они есть на её странице; для точного расчёта отправьте заявку с диагнозом или результатами анализов.",
      uz: "Bu klinikaga va sizning holatingizga bogʻliq. Agar klinika narxlarni koʻrsatgan boʻlsa, ular uning sahifasida turadi; aniq hisob-kitob uchun tashxis yoki tahlil natijalaringiz bilan soʻrov yuboring.",
      en: "It depends on the clinic and on your case. Where a clinic lists its prices, you will find them on its page; for an exact quote, send a request with your diagnosis or test results.",
    },
  },
  {
    q: { ru: "Health Checker ставит диагноз?", uz: "Health Checker tashxis qoʻyadimi?", en: "Does Health Checker give a diagnosis?" },
    a: {
      ru: "Нет. Health Checker только подсказывает по вашему описанию, к какому специалисту обратиться. Диагноз и план лечения даёт врач в клинике.",
      uz: "Yoʻq. Health Checker siz yozgan belgilarga qarab faqat qaysi mutaxassisga murojaat qilishni taklif qiladi. Tashxis va davolash rejasini klinikadagi shifokor beradi.",
      en: "No. Health Checker only suggests which specialist to see, based on what you describe. The diagnosis and the treatment plan come from a doctor at the clinic.",
    },
  },
];

/** Questions and answers, before the team and the contacts: the heading and a way to ask on the left (it stays in view on wide
 *  screens), the questions as white cards on the right. A card opens to its answer; the first one starts open. */
export function Faq() {
  const { lang, t } = useLang();
  const [open, setOpen] = useState<number | null>(0);
  const base = useId();

  function toContacts(event: MouseEvent<HTMLAnchorElement>) {
    if (glideTo("contacts")) event.preventDefault();
  }

  return (
    <section id="faq" className="faq" aria-labelledby="faq-title">
      <div className="wrap faq-layout">
        <div className="faq-head">
          <p className="faq-kicker">{t({ ru: "Вопросы и ответы", uz: "Savol-javob", en: "FAQ" })}</p>
          <h2 id="faq-title" className="faq-title">
            {lang === "uz" ? (
              <>
                Koʻp beriladigan <em>savollar</em>
              </>
            ) : lang === "en" ? (
              <>
                Questions <em>patients ask</em>
              </>
            ) : (
              <>
                Частые <em>вопросы</em>
              </>
            )}
          </h2>
          <p className="faq-lead">
            {t({
              ru: "Не нашли ответ? Напишите нам — поможем выбрать клинику.",
              uz: "Javob topmadingizmi? Bizga yozing, klinika tanlashda yordam beramiz.",
              en: "Didn't find your answer? Write to us and we'll help you choose a clinic.",
            })}
          </p>
          <a href="#contacts" className="pill-btn is-ink" onClick={toContacts}>
            {t({ ru: "Задать вопрос", uz: "Savol berish", en: "Ask a question" })}
            <span className="pill-btn-icon">
              <ArrowIcon />
            </span>
          </a>
        </div>

        <ul className="faq-list">
          {QUESTIONS.map((item, i) => {
            const isOpen = open === i;
            return (
              <li key={item.q.en} className={`faq-item${isOpen ? " is-open" : ""}`}>
                <h3>
                  <button
                    type="button"
                    id={`${base}-q${i}`}
                    aria-expanded={isOpen}
                    aria-controls={`${base}-a${i}`}
                    onClick={() => setOpen(isOpen ? null : i)}
                  >
                    <span>{t(item.q)}</span>
                    <span className="faq-icon" aria-hidden="true">
                      <Plus size={18} weight="bold" />
                    </span>
                  </button>
                </h3>
                <div id={`${base}-a${i}`} role="region" aria-labelledby={`${base}-q${i}`} className="faq-answer" inert={!isOpen}>
                  <div>
                    <p>{t(item.a)}</p>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
