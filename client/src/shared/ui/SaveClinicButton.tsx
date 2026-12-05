import { useState } from "react";
import { Heart } from "@phosphor-icons/react";
import { useLang } from "@/shared/i18n/lang";
import { toggleSavedClinic, useSavedClinics } from "@/shared/lib/saved-clinics";

/** The heart that saves a clinic for later (and for the comparison). Filled when the clinic is saved. */
export function SaveClinicButton({
  slug,
  name,
  className = "",
  size = 20,
  withLabel = false,
}: {
  slug: string;
  name: string;
  className?: string;
  size?: number;
  /** A short word ("Save" / "Saved") after the heart, for the clinic page action tiles. */
  withLabel?: boolean;
}) {
  const { t } = useLang();
  const saved = useSavedClinics().includes(slug);
  // The heart gives a small beat only when it is pressed, not when a saved clinic is shown.
  const [beat, setBeat] = useState(false);
  const label = saved
    ? t({ ru: `Убрать «${name}» из сохранённых`, uz: `«${name}»ni saqlanganlardan olib tashlash`, en: `Remove ${name} from saved` })
    : t({ ru: `Сохранить «${name}»`, uz: `«${name}»ni saqlash`, en: `Save ${name}` });
  return (
    <button
      type="button"
      className={`save-btn${saved ? " is-saved" : ""}${beat ? " is-beat" : ""} ${className}`.trim()}
      aria-pressed={saved}
      aria-label={label}
      title={label}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        setBeat(!saved);
        toggleSavedClinic(slug);
      }}
      onAnimationEnd={() => setBeat(false)}
    >
      <Heart size={size} weight={saved ? "fill" : withLabel ? "regular" : "bold"} aria-hidden="true" />
      {withLabel ? <span aria-hidden="true">{saved ? t({ ru: "Сохранено", uz: "Saqlangan", en: "Saved" }) : t({ ru: "Сохранить", uz: "Saqlash", en: "Save" })}</span> : null}
    </button>
  );
}
