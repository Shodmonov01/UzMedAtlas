import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { CheckCircle, Heart, PlusCircle } from "@phosphor-icons/react";
import { fetchClinics, type ClinicListItem } from "@/shared/api/client";
import { SITE_NAME, useSeo } from "@/shared/lib/seo";
import { useSavedClinics } from "@/shared/lib/saved-clinics";
import { countWord, useLang } from "@/shared/i18n/lang";
import { ArrowIcon } from "@/shared/ui/ArrowIcon";
import { ClinicCard } from "@/widgets/clinic-catalog/ClinicCatalog";
import { Icon } from "@/widgets/clinic-profile/ClinicProfile";

export const Route = createFileRoute("/saved")({
  component: SavedPage,
});

/** How many clinics fit side by side in the comparison. */
const COMPARE_MAX = 3;

const L = {
  catalog: { ru: "Каталог клиник", uz: "Klinikalar katalogi", en: "Clinic catalog" },
  title: { ru: "Сохранённые клиники", uz: "Saqlangan klinikalar", en: "Saved clinics" },
  kicker: { ru: "Сохранённые", uz: "Saqlanganlar", en: "Saved" },
  lead: {
    ru: "Отметьте две или три клиники и сравните их рядом: специалисты, языки, время ответа.",
    uz: "Ikki yoki uchta klinikani belgilang va ularni yonma-yon solishtiring: mutaxassislar, tillar, javob vaqti.",
    en: "Pick two or three clinics and compare them side by side: specialists, languages, reply time.",
  },
  leadOne: {
    ru: "Сохраните ещё одну клинику — и их можно будет сравнить рядом.",
    uz: "Yana bitta klinikani saqlang, shunda ularni yonma-yon solishtirish mumkin boʻladi.",
    en: "Save one more clinic to compare them side by side.",
  },
  emptyTitle: { ru: "Пока ничего не сохранено", uz: "Hozircha hech narsa saqlanmagan", en: "Nothing saved yet" },
  emptyText: {
    ru: "Нажмите на сердечко у клиники в каталоге или на её странице — она появится здесь.",
    uz: "Katalogda yoki klinika sahifasida yurakchani bosing, klinika shu yerda paydo boʻladi.",
    en: "Tap the heart on a clinic in the catalog or on its page, and it will show up here.",
  },
  find: { ru: "Найти клинику", uz: "Klinika topish", en: "Find a clinic" },
  add: { ru: "Добавить к сравнению", uz: "Solishtirishga qoʻshish", en: "Add to comparison" },
  added: { ru: "В сравнении", uz: "Solishtirishda", en: "In comparison" },
  full: { ru: "Сравнить можно до трёх клиник", uz: "Koʻpi bilan uchta klinikani solishtirish mumkin", en: "Up to three clinics can be compared" },
  compare: { ru: "Сравнить", uz: "Solishtirish", en: "Compare" },
  pickMore: { ru: "Отметьте ещё одну", uz: "Yana bittasini belgilang", en: "Pick one more" },
  loading: { ru: "Загружаем клиники…", uz: "Klinikalar yuklanmoqda…", en: "Loading clinics…" },
  loadError: { ru: "Не удалось загрузить клиники. Обновите страницу.", uz: "Klinikalarni yuklab boʻlmadi. Sahifani yangilang.", en: "Could not load the clinics. Please reload the page." },
};

function SavedPage() {
  const { lang, t } = useLang();
  useSeo({ title: `${t(L.title)} | ${SITE_NAME}`, noindex: true });
  const saved = useSavedClinics();
  const clinics = useQuery({ queryKey: ["clinics", "all"], queryFn: () => fetchClinics({ sort: "name" }) });

  const bySlug = new Map((clinics.data ?? []).map((clinic) => [clinic.slug, clinic]));
  const items = saved.map((slug) => bySlug.get(slug)).filter((clinic): clinic is ClinicListItem => Boolean(clinic));
  // A saved clinic can be off the catalog for a while (back in moderation after an edit); it stays saved, unseen.
  const available = items.map((clinic) => clinic.slug);

  // Until the visitor picks, the newest three saved clinics are in the comparison.
  const [picked, setPicked] = useState<string[] | null>(null);
  const chosen = (picked ?? available.slice(0, COMPARE_MAX)).filter((slug) => available.includes(slug));
  const full = chosen.length >= COMPARE_MAX;

  const toggle = (slug: string) =>
    setPicked(chosen.includes(slug) ? chosen.filter((s) => s !== slug) : full ? chosen : [...chosen, slug]);

  return (
    <div className="sv">
      <div className="wrap">
        <nav className="cp-crumbs" aria-label={t({ ru: "Навигационная цепочка", uz: "Sahifa yoʻli", en: "Breadcrumbs" })}>
          <Link to="/" hash="catalog">
            {t(L.catalog)}
          </Link>
          <span aria-hidden="true">
            <Icon name="chevron" size={14} />
          </span>
          <span>{t(L.kicker)}</span>
        </nav>

        <header className="sv-head">
          <div>
            <h1>{t(L.title)}</h1>
            {items.length ? (
              <p>
                <b>
                  {items.length} {countWord(lang, items.length, { ru: ["клиника", "клиники", "клиник"], uz: "ta klinika", en: ["clinic", "clinics"] })}
                </b>
                {" · "}
                {items.length > 1 ? t(L.lead) : t(L.leadOne)}
              </p>
            ) : null}
          </div>
        </header>

        {clinics.isLoading && saved.length ? <p className="sv-note">{t(L.loading)}</p> : null}
        {clinics.isError ? <p className="sv-note">{t(L.loadError)}</p> : null}

        {!saved.length || (clinics.isSuccess && !items.length) ? (
          <div className="sv-empty">
            <span className="sv-empty-icon" aria-hidden="true">
              <Heart size={30} weight="duotone" />
            </span>
            <h2>{t(L.emptyTitle)}</h2>
            <p>{t(L.emptyText)}</p>
            <Link to="/" hash="catalog" className="pill-btn is-ink">
              {t(L.find)}
              <span className="pill-btn-icon">
                <ArrowIcon />
              </span>
            </Link>
          </div>
        ) : null}

        {items.length ? (
          <div className="clinic-tiles sv-tiles">
            {items.map((clinic) => {
              const on = chosen.includes(clinic.slug);
              const blocked = !on && full;
              return (
                <ClinicCard
                  key={clinic.id}
                  clinic={clinic}
                  footer={
                    items.length > 1 ? (
                      <button
                        type="button"
                        className={`sv-compare${on ? " is-on" : ""}`}
                        aria-pressed={on}
                        disabled={blocked}
                        title={blocked ? t(L.full) : undefined}
                        onClick={() => toggle(clinic.slug)}
                      >
                        {on ? <CheckCircle size={19} weight="fill" aria-hidden="true" /> : <PlusCircle size={19} weight="bold" aria-hidden="true" />}
                        {on ? t(L.added) : t(L.add)}
                      </button>
                    ) : null
                  }
                />
              );
            })}
          </div>
        ) : null}
      </div>

      {items.length > 1 ? (
        <div className="sv-bar" role="region" aria-label={t(L.compare)}>
          <span className="sv-bar-count">
            <b>
              {chosen.length}/{COMPARE_MAX}
            </b>
            {chosen.length < 2 ? t(L.pickMore) : t(L.added)}
          </span>
          {chosen.length >= 2 ? (
            <Link to="/compare" search={{ c: chosen.join(",") }} className="pill-btn is-light">
              {t(L.compare)}
              <span className="pill-btn-icon">
                <ArrowIcon />
              </span>
            </Link>
          ) : (
            <span className="pill-btn is-light is-off" aria-disabled="true">
              {t(L.compare)}
            </span>
          )}
        </div>
      ) : null}
    </div>
  );
}
