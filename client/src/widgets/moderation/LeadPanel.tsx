import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Phone } from "@phosphor-icons/react";
import { fetchAdminLead, updateAdminLead, type CabinetLead } from "@/shared/api/cabinet";
import { countWord } from "@/shared/i18n/lang";
import { Modal, askConfirm } from "@/shared/ui/Modal";
import { CopyButton, WayIcon, prettyPhone, when } from "@/widgets/cabinet/lead-parts";
import { CONTACT_TEXT, COUNTRY_TEXT, DURATION_TEXT, GENDER_TEXT, HOURS_TEXT, LEAD_STATUS_TEXT } from "@/widgets/cabinet/lead-text";
import { WsLoading, WsNote } from "@/widgets/workspace/Workspace";

const STATUSES = ["new", "contacted", "closed"] as const;

/** One patient request in a panel over the list: the status, what they ask for, how to reach them, and the
 *  moderators' note. The list stays where it was underneath. */
export function LeadPanel({ id, onClose, onSaved }: { id: string; onClose: () => void; onSaved: (message: string) => void }) {
  const lead = useQuery({ queryKey: ["admin-lead", id], queryFn: () => fetchAdminLead(id), retry: false });
  const [dirty, setDirty] = useState(false);
  const data = lead.data;

  async function close() {
    if (dirty && !(await askConfirm({ title: "Закрыть без сохранения?", text: "Заметка изменена, но не сохранена.", confirm: "Закрыть", tone: "danger" }))) return;
    onClose();
  }

  return (
    <Modal
      place="side"
      title={data?.fullName ?? "Заявка"}
      text={data ? `${data.clinic?.nameRu || data.clinic?.nameEn || "Клиника не указана"} · ${when("ru", data.createdAt).full}` : undefined}
      closeLabel="Закрыть"
      onClose={() => void close()}
    >
      {lead.isLoading ? <WsLoading label="Загружаем заявку…" /> : null}
      {lead.isError ? <WsNote tone="danger" title="Не удалось открыть заявку" /> : null}
      {data ? <LeadBody key={data.id} lead={data} onDirty={setDirty} onSaved={onSaved} /> : null}
    </Modal>
  );
}

function LeadBody({ lead, onDirty, onSaved }: { lead: CabinetLead; onDirty: (dirty: boolean) => void; onSaved: (message: string) => void }) {
  const qc = useQueryClient();
  const [notes, setNotes] = useState(lead.notes || "");
  const changed = notes.trim() !== (lead.notes || "");
  useEffect(() => onDirty(changed), [changed, onDirty]);

  const patch = useMutation({
    mutationFn: (payload: { status?: string; notes?: string | null }) => updateAdminLead(lead.id, payload),
    onSuccess: (_data, payload) => {
      qc.setQueryData<CabinetLead>(["admin-lead", lead.id], (prev) => (prev ? { ...prev, ...payload } : prev));
      void qc.invalidateQueries({ queryKey: ["admin-leads"] });
      void qc.invalidateQueries({ queryKey: ["admin-stats"] });
      onSaved(payload.status ? `Статус: ${LEAD_STATUS_TEXT[payload.status].ru}` : "Заметка сохранена");
    },
  });

  const tel = `tel:${lead.phone.replace(/[^\d+]/g, "")}`;
  const need = (lead.symptoms || lead.medicalNeed || "").trim();
  const extra = lead.symptoms && lead.medicalNeed && lead.medicalNeed.trim() !== lead.symptoms.trim() ? lead.medicalNeed.trim() : "";
  const specialty = lead.recommendedSpecialty?.nameRu || lead.recommendedSpecialty?.nameEn;
  const facts: [string, string | null | undefined][] = [
    ["Страна", COUNTRY_TEXT[lead.country]?.ru ?? lead.country],
    ["Направление", specialty],
    ["Возраст", lead.age != null ? `${lead.age} ${countWord("ru", lead.age, { ru: ["год", "года", "лет"], uz: "yosh", en: ["year old", "years old"] })}` : null],
    ["Пол", lead.gender ? GENDER_TEXT[lead.gender]?.ru : null],
    ["Как давно", lead.duration ? DURATION_TEXT[lead.duration]?.ru : null],
    ["Для кого", lead.forChild ? "Для ребёнка" : null],
    ["Приезд", lead.arrivalDate ? `${lead.arrivalType === "approximate" ? "~ " : ""}${lead.arrivalDate}` : null],
    ["Удобное время", lead.preferredHours ? HOURS_TEXT[lead.preferredHours]?.ru : null],
    ["Источник", lead.source === "checker" ? "Health Checker" : "Каталог"],
  ];
  const lines = [
    lead.telegram ? { method: "telegram", label: "Telegram", text: `@${lead.telegram}`, href: `https://t.me/${lead.telegram}` } : null,
    lead.telegramPhone ? { method: "telegram", label: "Номер в Telegram", text: prettyPhone(lead.telegramPhone), href: `https://t.me/+${lead.telegramPhone.replace(/\D/g, "")}` } : null,
    lead.email ? { method: "email", label: "Email", text: lead.email, href: `mailto:${lead.email}` } : null,
  ].filter((line) => line !== null);

  return (
    <>
      <section className="lx-card">
        <h3 className="lx-card-title">Статус</h3>
        <div className="lx-pills mt-3" role="group" aria-label="Статус">
          {STATUSES.map((s) => (
            <button key={s} type="button" className={`is-${s}${lead.status === s ? " is-active" : ""}`} aria-pressed={lead.status === s} disabled={patch.isPending || lead.status === s} onClick={() => patch.mutate({ status: s })}>
              <i aria-hidden="true" />
              {LEAD_STATUS_TEXT[s].ru}
            </button>
          ))}
        </div>
        {patch.isError ? (
          <p className="ce-error mt-3" role="alert">
            Не удалось сохранить. Попробуйте ещё раз.
          </p>
        ) : null}
      </section>

      <section className="lx-card">
        <h3 className="lx-card-title">Контакты</h3>
        <div className="lx-phone">
          <div className="min-w-0">
            <small>Телефон</small>
            <a href={tel}>{prettyPhone(lead.phone)}</a>
          </div>
          <div className="lx-round-row">
            <a className="lx-round is-ink" href={tel} aria-label="Позвонить" title="Позвонить">
              <Phone size={18} weight="fill" />
            </a>
            <CopyButton value={lead.phone} label="Скопировать" />
          </div>
        </div>
        {lines.length ? (
          <ul className="lx-lines">
            {lines.map((line) => (
              <li key={line.label}>
                <WayIcon method={line.method} look="dot" />
                <span>
                  <small>{line.label}</small>
                  <a href={line.href} target="_blank" rel="noreferrer">
                    {line.text}
                  </a>
                </span>
                <CopyButton value={line.text} label="Скопировать" />
              </li>
            ))}
          </ul>
        ) : null}
        <p className="lx-pref">
          Пациент выбрал связь: <b>{CONTACT_TEXT[lead.contactMethod]?.ru ?? lead.contactMethod}</b>
        </p>
      </section>

      <section className="lx-card">
        <h3 className="lx-card-title">{lead.source === "checker" ? "Жалобы пациента" : "Запрос"}</h3>
        {need ? <p className="lx-need-text">{need}</p> : null}
        {extra ? <p className="lx-need-extra">{extra}</p> : null}
        <ul className="lx-facts">
          {facts.map(([label, value]) =>
            value ? (
              <li key={label}>
                <small>{label}</small>
                <b>{value}</b>
              </li>
            ) : null,
          )}
        </ul>
      </section>

      <section className="lx-card">
        <h3 className="lx-card-title">Заметка модератора</h3>
        <textarea className="lx-text" rows={4} maxLength={4000} value={notes} aria-label="Заметка модератора" placeholder="Что уже сделано по заявке" onChange={(e) => setNotes(e.target.value)} />
        <div className="lx-save">
          <small>{changed ? "Есть несохранённые изменения" : lead.notes ? "Сохранено" : ""}</small>
          <button type="button" className="cab-btn is-ink" disabled={patch.isPending || !changed} onClick={() => patch.mutate({ notes: notes.trim() })}>
            Сохранить
          </button>
        </div>
      </section>
    </>
  );
}
