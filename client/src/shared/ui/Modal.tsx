import { useEffect, useId, useRef, useSyncExternalStore, type ReactNode } from "react";
import { Question, Warning, X } from "@phosphor-icons/react";

type Tone = "default" | "danger";

/** A window over the page, on the browser's own <dialog>: the page behind cannot be reached, Escape and a press on the
 *  dim close it, and the focus returns to where it was. "center" is a small card (a sheet from the bottom on phones),
 *  "side" a tall panel on the right for a whole record. Render it only while it is open. */
export function Modal({
  title,
  text,
  icon,
  tone = "default",
  place = "center",
  busy = false,
  closeLabel,
  onClose,
  children,
  footer,
}: {
  title: ReactNode;
  text?: ReactNode;
  icon?: ReactNode;
  tone?: Tone;
  place?: "center" | "side";
  /** While an action runs the window stays open. */
  busy?: boolean;
  closeLabel: string;
  onClose: () => void;
  children?: ReactNode;
  footer?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const pressedOutside = useRef(false);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const before = document.activeElement;
    const root = document.documentElement;
    // The page stops scrolling; its scrollbar's room is kept as padding, so nothing jumps sideways.
    if (!root.classList.contains("has-modal")) root.style.setProperty("--scrollbar", `${window.innerWidth - root.clientWidth}px`);
    root.classList.add("has-modal");
    if (!dialog.open) dialog.showModal();
    // Start on the control marked for it (data-autofocus), else on the window itself rather than on its close button.
    (dialog.querySelector<HTMLElement>("[data-autofocus]") ?? dialog).focus();
    return () => {
      dialog.close();
      if (!document.querySelector("dialog.md[open]")) root.classList.remove("has-modal");
      if (before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true });
    };
  }, []);

  return (
    <dialog
      ref={ref}
      className={`md is-${place}`}
      tabIndex={-1}
      aria-labelledby={titleId}
      // Escape: React decides, so a running action is not cut off.
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        if (!busy) onClose();
      }}
      // Only a press that both starts and ends on the dim closes (not a text selection dragged out of a field).
      onPointerDown={(e) => {
        pressedOutside.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        // The window may sit inside a clickable row in the React tree.
        e.stopPropagation();
        if (e.target === e.currentTarget && pressedOutside.current && !busy) onClose();
      }}
    >
      <div className="md-box">
        <header className="md-head">
          {icon ? <span className={`md-icon is-${tone}`}>{icon}</span> : null}
          <div className="md-head-text">
            <h2 id={titleId}>{title}</h2>
            {text ? <div className="md-text">{text}</div> : null}
          </div>
          <button type="button" className="md-close" aria-label={closeLabel} title={closeLabel} disabled={busy} onClick={onClose}>
            <X size={18} weight="bold" />
          </button>
        </header>
        {children ? <div className="md-body">{children}</div> : null}
        {footer ? <footer className="md-foot">{footer}</footer> : null}
      </div>
    </dialog>
  );
}

export type ConfirmOptions = {
  title: string;
  text?: ReactNode;
  /** The word on the main button: the action itself ("Delete"), not "OK". */
  confirm: string;
  tone?: Tone;
};
type Pending = ConfirmOptions & { id: number; resolve: (answer: boolean) => void };

let pending: Pending | null = null;
let nextId = 1;
const listeners = new Set<() => void>();
function setPending(value: Pending | null) {
  pending = value;
  listeners.forEach((listener) => listener());
}

/** Asks before an action, in the site's own window instead of the browser's: `if (!(await askConfirm({…}))) return;`.
 *  <ConfirmHost /> in the frame of the cabinet and of the moderation desk draws it. */
export function askConfirm(options: ConfirmOptions): Promise<boolean> {
  pending?.resolve(false);
  return new Promise((resolve) => setPending({ ...options, id: nextId++, resolve }));
}

export function ConfirmHost({ cancelLabel, closeLabel }: { cancelLabel: string; closeLabel: string }) {
  const current = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => pending,
  );
  // Leaving the cabinet with a question open answers it with "no".
  useEffect(
    () => () => {
      pending?.resolve(false);
      pending = null;
    },
    [],
  );
  if (!current) return null;
  const answer = (value: boolean) => {
    setPending(null);
    current.resolve(value);
  };
  const danger = current.tone === "danger";
  return (
    <Modal
      key={current.id}
      title={current.title}
      text={current.text}
      tone={current.tone}
      icon={danger ? <Warning size={22} weight="fill" /> : <Question size={22} weight="bold" />}
      closeLabel={closeLabel}
      onClose={() => answer(false)}
      footer={
        <>
          {/* A dangerous question starts on "Cancel", so a stray Enter changes nothing. */}
          <button type="button" className="cab-btn" data-autofocus={danger || undefined} onClick={() => answer(false)}>
            {cancelLabel}
          </button>
          <button type="button" className={`cab-btn ${danger ? "is-red" : "is-ink"}`} data-autofocus={!danger || undefined} onClick={() => answer(true)}>
            {current.confirm}
          </button>
        </>
      }
    />
  );
}
