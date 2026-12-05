import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ImageSquare, Plus, UploadSimple } from "@phosphor-icons/react";
import { uploadCabinetFile } from "@/shared/api/cabinet";
import { useLang } from "@/shared/i18n/lang";
import { uploadProblemText } from "@/shared/lib/prepare-image";

/* Pieces shared by the clinic and branch editors in the cabinet. */

/** A form control with its name above and an optional hint below. A text kept in Russian and English carries its
 *  language, and only the language picked in the switch is shown (both are still saved). */
export function F({ label, hint, wide, lang, children }: { label: string; hint?: string; wide?: boolean; lang?: "ru" | "en"; children: ReactNode }) {
  return (
    <label className={`ws-field ce-f${lang ? ` is-${lang}` : ""}${wide ? " is-wide" : ""}`}>
      <span className="ws-field-label">
        {label}
        {lang ? <i className="ce-lang-badge">{lang.toUpperCase()}</i> : null}
      </span>
      {children}
      {hint ? <span className="ws-field-hint">{hint}</span> : null}
    </label>
  );
}

/** A picture chosen as a file: its preview, "choose" and "remove". It is uploaded at once; the link goes to onChange. */
export function PhotoPicker({ value, onChange, disabled, round = false }: { value: string | null; onChange: (url: string | null) => Promise<void> | void; disabled?: boolean; round?: boolean }) {
  const { t } = useLang();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const errorText = useUploadErrorText();
  return (
    <div className="ce-photo">
      <span className={`ce-photo-preview${round ? " is-round" : ""}`}>{value ? <img src={value} alt="" /> : <ImageSquare size={26} weight="duotone" />}</span>
      {!disabled ? (
        <div className="ce-photo-actions">
          <label className={`cab-btn${busy ? " is-busy" : ""}`}>
            <UploadSimple size={17} weight="bold" />
            {busy ? t({ uz: "Yuklanmoqda…", ru: "Загружаем…", en: "Uploading…" }) : value ? t({ uz: "Boshqasini tanlash", ru: "Выбрать другое", en: "Choose another" }) : t({ uz: "Rasm tanlash", ru: "Выбрать фото", en: "Choose a photo" })}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              className="hidden"
              disabled={busy}
              onChange={async (e) => {
                const input = e.target;
                const file = input.files?.[0];
                if (!file) return;
                setBusy(true);
                setError(null);
                try {
                  await onChange(await uploadCabinetFile(file));
                } catch (err) {
                  setError(errorText([err]));
                } finally {
                  setBusy(false);
                  input.value = "";
                }
              }}
            />
          </label>
          {value && !busy ? (
            <button type="button" className="ce-link is-danger" onClick={() => void onChange(null)}>
              {t({ uz: "Olib tashlash", ru: "Убрать", en: "Remove" })}
            </button>
          ) : null}
          {error ? <span className="ce-error">{error}</span> : null}
        </div>
      ) : null}
    </div>
  );
}

/** Uploads the photos one by one, so one bad file does not stop the rest; returns how many went in and the errors. */
export async function uploadEach(files: File[], add: (file: File) => Promise<unknown>) {
  let added = 0;
  const errors: unknown[] = [];
  for (const file of files) {
    try {
      await add(file);
      added += 1;
    } catch (error) {
      errors.push(error);
    }
  }
  return { added, errors };
}

const hasFiles = (event: DragEvent) => Array.from(event.dataTransfer?.types || []).includes("Files");

/** The photo uploader of a gallery: click to choose, or drag photos from the computer anywhere onto the page; while
 *  they are dragged over the window a full-page sheet says where they will go. */
export function PhotoDrop({ busy, onFiles, note }: { busy: boolean; onFiles: (files: File[]) => void; note?: string }) {
  const { t } = useLang();
  const [over, setOver] = useState(false);
  const latest = useRef({ busy, onFiles });
  latest.current = { busy, onFiles };

  useEffect(() => {
    let depth = 0;
    // A drag that starts on the page (a picture, a link) is not a file from the computer, even when the browser
    // offers it as one.
    let inside = false;
    const begin = () => {
      inside = true;
    };
    const finish = () => {
      inside = false;
    };
    const enter = (event: DragEvent) => {
      if (inside || !hasFiles(event)) return;
      event.preventDefault();
      depth += 1;
      setOver(true);
    };
    const move = (event: DragEvent) => {
      if (inside || !hasFiles(event)) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = latest.current.busy ? "none" : "copy";
    };
    const leave = (event: DragEvent) => {
      if (inside || !hasFiles(event)) return;
      depth = Math.max(0, depth - 1);
      if (!depth) setOver(false);
    };
    const drop = (event: DragEvent) => {
      if (inside || !hasFiles(event)) return;
      event.preventDefault();
      depth = 0;
      setOver(false);
      const files = Array.from(event.dataTransfer?.files || []);
      if (files.length && !latest.current.busy) latest.current.onFiles(files);
    };
    window.addEventListener("dragstart", begin);
    window.addEventListener("dragend", finish);
    window.addEventListener("dragenter", enter);
    window.addEventListener("dragover", move);
    window.addEventListener("dragleave", leave);
    window.addEventListener("drop", drop);
    return () => {
      window.removeEventListener("dragstart", begin);
      window.removeEventListener("dragend", finish);
      window.removeEventListener("dragenter", enter);
      window.removeEventListener("dragover", move);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("drop", drop);
    };
  }, []);

  return (
    <>
      <label className={`ce-drop${busy ? " is-busy" : ""}${over ? " is-over" : ""}`}>
        <UploadSimple size={26} />
        <strong>{busy ? t({ uz: "Yuklanmoqda…", ru: "Загружаем…", en: "Uploading…" }) : t({ uz: "Rasmlarni shu yerga tashlang yoki bosib tanlang", ru: "Перетащите фото сюда или нажмите, чтобы выбрать", en: "Drop photos here or click to choose" })}</strong>
        <small>{t({ uz: "JPG, PNG yoki WEBP · bir nechtasini birdan · katta rasmlar oʻzi kichraytiriladi", ru: "JPG, PNG или WEBP · можно несколько сразу · большие фото уменьшаются сами", en: "JPG, PNG or WEBP · several at once · large photos are shrunk for you" })}</small>
        <input
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          disabled={busy}
          onChange={(e) => {
            const input = e.target;
            const files = Array.from(input.files || []);
            input.value = "";
            if (files.length) onFiles(files);
          }}
        />
      </label>
      {over
        ? createPortal(
            <div className="ce-dropsheet" aria-hidden="true">
              <div className="ce-dropsheet-frame">
                <UploadSimple size={44} />
                <strong>{busy ? t({ uz: "Avvalgi rasmlar yuklanmoqda…", ru: "Ещё загружаем предыдущие фото…", en: "Still uploading the previous photos…" }) : t({ uz: "Rasmlarni qoʻyib yuboring", ru: "Отпустите, чтобы добавить фото", en: "Release to add the photos" })}</strong>
                {note && !busy ? <small>{note}</small> : null}
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

type SortDrag = { id: string; order: string[]; x: number; y: number; w: number; src?: string };

/**
 * Reordering a photo grid by dragging: with a mouse the whole card is picked up, with a finger the handle (the rest of
 * the card still scrolls the page). The picked card leaves a dashed gap that moves through the grid, a copy follows
 * the pointer, the page scrolls near the top and bottom edges, and the new order is saved on release. The handle also
 * moves its photo with the arrow keys.
 */
export function useSortableGrid(ids: string[], onSort: (ids: string[]) => Promise<unknown> | void, disabled = false) {
  const [drag, setDrag] = useState<SortDrag | null>(null);
  const [pending, setPending] = useState<string[] | null>(null);
  const key = ids.join(",");
  useEffect(() => setPending(null), [key]);
  const wanted = drag?.order ?? pending ?? ids;
  const order = wanted.length === ids.length && wanted.every((id) => ids.includes(id)) ? wanted : ids;
  const latest = useRef({ order, onSort, disabled, key });
  latest.current = { order, onSort, disabled, key };

  function commit(next: string[]) {
    if (next.join(",") === latest.current.key) return;
    setPending(next);
    void Promise.resolve(latest.current.onSort(next)).finally(() => setPending(null));
  }

  function onPointerDown(event: React.PointerEvent<HTMLElement>) {
    if (latest.current.disabled || (event.pointerType === "mouse" && event.button !== 0)) return;
    const target = event.target as HTMLElement;
    const onHandle = !!target.closest("[data-sort-handle]");
    if (!onHandle && (event.pointerType !== "mouse" || target.closest("button, label, input, select, a"))) return;
    const card = event.currentTarget;
    const id = card.dataset.sortId;
    const grid = card.parentElement;
    if (!id || !grid) return;
    if (event.pointerType === "mouse") event.preventDefault();
    const rect = card.getBoundingClientRect();
    const grab = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    const from = { x: event.clientX, y: event.clientY };
    const src = card.querySelector("img")?.currentSrc;
    let pointer = { ...from };
    let order = latest.current.order.slice();
    let started = false;
    let frame = 0;

    const place = () => {
      const over = document.elementFromPoint(pointer.x, pointer.y)?.closest<HTMLElement>("[data-sort-id]");
      const overId = over && grid.contains(over) ? over.dataset.sortId : undefined;
      if (overId && overId !== id && order.includes(overId)) {
        const to = order.indexOf(overId);
        order = order.filter((item) => item !== id);
        order.splice(to, 0, id);
      }
      setDrag({ id, order, x: pointer.x - grab.x, y: pointer.y - grab.y, w: rect.width, src });
    };
    const tick = () => {
      const edge = 80;
      let dy = 0;
      if (pointer.y < edge) dy = -Math.ceil((edge - pointer.y) / 5);
      else if (pointer.y > window.innerHeight - edge) dy = Math.ceil((pointer.y - (window.innerHeight - edge)) / 5);
      if (dy) {
        window.scrollBy(0, dy);
        place();
      }
      frame = requestAnimationFrame(tick);
    };
    const move = (ev: PointerEvent) => {
      pointer = { x: ev.clientX, y: ev.clientY };
      if (!started) {
        if (Math.hypot(pointer.x - from.x, pointer.y - from.y) < 6) return;
        started = true;
        document.documentElement.classList.add("is-sorting");
        frame = requestAnimationFrame(tick);
      }
      ev.preventDefault();
      place();
    };
    const stop = (save: boolean) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      cancelAnimationFrame(frame);
      document.documentElement.classList.remove("is-sorting");
      if (!started) return;
      setDrag(null);
      if (save) commit(order);
    };
    const up = () => stop(true);
    const cancel = () => stop(false);
    window.addEventListener("pointermove", move, { passive: false });
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
  }

  /** Props for each card: its id and the pick-up. */
  const item = (id: string) => ({
    "data-sort-id": id,
    onPointerDown,
    className: `ce-photo-item${disabled ? "" : " is-sortable"}${drag?.id === id ? " is-dragging" : ""}`,
  });

  /** Props for the handle: arrow keys move the photo one place. */
  const handle = (id: string) => ({
    "data-sort-handle": "",
    onKeyDown: (event: React.KeyboardEvent) => {
      const step = event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : 0;
      if (!step || latest.current.disabled) return;
      event.preventDefault();
      const list = latest.current.order.slice();
      const from = list.indexOf(id);
      const to = from + step;
      if (from < 0 || to < 0 || to >= list.length) return;
      [list[from], list[to]] = [list[to], list[from]];
      commit(list);
    },
  });

  const ghost = drag
    ? createPortal(
        <div className="ce-sort-ghost" style={{ left: drag.x, top: drag.y, width: drag.w }} aria-hidden="true">
          {drag.src ? <img src={drag.src} alt="" /> : null}
        </div>,
        document.body,
      )
    : null;

  return { order, item, handle, ghost, sorting: !!drag };
}

/** The message after a batch of uploads: which files did not go in and why (or a general "try again"). */
export function useUploadErrorText() {
  const { t } = useLang();
  return (errors: unknown[]) =>
    uploadProblemText(errors, t) ?? t({ uz: "Bajarib boʻlmadi. Qayta urinib koʻring.", ru: "Не получилось. Попробуйте ещё раз.", en: "That did not work. Please try again." });
}

/** A dashed "+ Add …" button that opens its form; the form closes again after adding. */
export function AddPanel({ label, open, onOpen, onClose, children }: { label: string; open: boolean; onOpen: () => void; onClose: () => void; children: ReactNode }) {
  const { t } = useLang();
  if (!open) {
    return (
      <button type="button" className="ce-add" onClick={onOpen}>
        <Plus size={18} weight="bold" />
        {label}
      </button>
    );
  }
  return (
    <div className="ce-add-panel">
      <div className="ce-add-head">
        <strong>{label}</strong>
        <button type="button" className="ce-link" onClick={onClose}>
          {t({ uz: "Bekor qilish", ru: "Отмена", en: "Cancel" })}
        </button>
      </div>
      {children}
    </div>
  );
}
