import { HOME_DESCRIPTION, HOME_TITLE, useSeo } from "@/shared/lib/seo";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import { catalogSearchSchema } from "@/shared/lib/catalog-search";
import { useLang } from "@/shared/i18n/lang";
import { glideTo } from "@/shared/lib/gsap";
import { ClinicCatalog, type CatalogSearch } from "@/widgets/clinic-catalog/ClinicCatalog";
import { HomeHero } from "@/widgets/home/HomeHero";
import { Manifesto } from "@/widgets/home/Manifesto";
import { Gallery } from "@/widgets/home/Gallery";
import { Directions } from "@/widgets/home/Directions";
import { Team } from "@/widgets/team/Team";
import { Contacts } from "@/widgets/home/Contacts";
import { Faq } from "@/widgets/home/Faq";
import { Association } from "@/widgets/home/Association";
import { Visa } from "@/widgets/home/Visa";

export const Route = createFileRoute("/")({
  validateSearch: catalogSearchSchema,
  component: HomePage,
});

/** The home page tells the medical-tourism story top to bottom: the film, why Uzbekistan, the country in photos, the directions, the clinic catalog (with travel partners and hotels), visa-free entry, the association behind it, the questions patients ask, the team and the contacts. */
function HomePage() {
  const { t } = useLang();
  useSeo({
    title: t({ ru: "Медицинский туризм в Узбекистане — проверенные клиники и лечение | MEDGUIDE UZ", uz: "Oʻzbekistonda tibbiy turizm — tekshirilgan klinikalar va davolanish | MEDGUIDE UZ", en: HOME_TITLE }),
    description: t({
      ru: "Медицинский туризм в Узбекистане: проверенные частные клиники в Ташкенте, Самарканде и Бухаре. Сравните врачей, цены и оборудование, получите план лечения за 24 часа.",
      uz: "Oʻzbekistonda tibbiy turizm: Toshkent, Samarqand va Buxorodagi tekshirilgan xususiy klinikalar. Shifokorlar, narxlar va uskunalarni solishtiring, 24 soat ichida davolash rejasini oling.",
      en: HOME_DESCRIPTION,
    }),
  });
  const search = Route.useSearch();
  const navigate = Route.useNavigate();

  // A new search glides to the results, clear of the fixed header (96px above their top).
  useEffect(() => {
    if (search.specialty || search.q || search.city || search.service) glideTo("clinic-results", 96);
  }, [search.specialty, search.q, search.city, search.service]);

  function patchSearch(patch: Partial<CatalogSearch>) {
    void navigate({
      search: (prev) => {
        const next = { ...prev, ...patch };
        for (const key of Object.keys(next) as (keyof typeof next)[]) {
          if (!next[key]) delete next[key];
        }
        return next;
      },
      // Filters change the URL only; the page stays where the reader is.
      resetScroll: false,
    });
  }

  return (
    <div className="home">
      <HomeHero />
      <Manifesto />
      <Gallery />
      <Directions onPick={(specialty) => patchSearch({ specialty })} />
      <ClinicCatalog search={search} onPatchSearch={patchSearch} onClearSearch={() => void navigate({ search: {}, resetScroll: false })} />
      <Visa />
      <Association />
      <Faq />
      <Team />
      <Contacts />
    </div>
  );
}
