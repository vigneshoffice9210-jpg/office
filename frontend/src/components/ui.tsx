"use client";
import { CircleAlert, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { ApiFailure, photoUrl } from "./api";
import { Mark } from "./mark";

export function Button({ busy, tone = "black", className = "", children, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { busy?: boolean; tone?: "pink" | "black" | "line" | "white" }) {
  return <button type="button" {...p} disabled={p.disabled || busy} aria-busy={busy} className={`btn btn-${tone} ${className}`}>{busy && <Mark loading className="w-6" />}{children}</button>;
}
export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string | null; children: (a: { id: string; "aria-describedby"?: string; "aria-invalid"?: boolean }) => React.ReactNode }) {
  const id = useId();
  return (
    <div><label htmlFor={id} className="mb-1.5 block font-semibold">{label}</label>
      {children({ id, "aria-describedby": hint || error ? `${id}-d` : undefined, "aria-invalid": error ? true : undefined })}
      {(error || hint) && <p id={`${id}-d`} className={`mt-1.5 text-sm ${error ? "font-medium text-pink-deep" : "text-mute"}`}>{error || hint}</p>}
    </div>
  );
}
export const Alert = ({ children }: { children: React.ReactNode }) => (
  <div role="alert" className="flex gap-3 rounded-2xl bg-pink-soft p-4 font-medium text-pink-deep"><CircleAlert className="mt-0.5 size-5 shrink-0" aria-hidden /><div>{children}</div></div>
);
export function Chips<T extends string>({ label, options, value, onChange, max }: { label: string; options: readonly { id: T; label: string }[]; value: T[]; onChange: (v: T[]) => void; max?: number }) {
  return (
    <fieldset><legend className="mb-2 font-semibold">{label}</legend><div className="flex flex-wrap gap-2">{options.map((o) => {
      const on = value.includes(o.id), full = !on && max !== undefined && max > 1 && value.length >= max;
      return <button key={o.id} type="button" aria-pressed={on} disabled={full} onClick={() => onChange(max === 1 ? [o.id] : on ? value.filter((v) => v !== o.id) : [...value, o.id])}
        className={`min-h-11 rounded-full border-2 px-4 text-[.95rem] font-medium transition active:scale-95 disabled:opacity-40 ${on ? "border-ink bg-ink text-paper" : "border-line hover:border-ink"}`}>{o.label}</button>;
    })}</div></fieldset>
  );
}
export function Switch({ label, hint, checked, onChange, disabled }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={checked} disabled={disabled} onClick={() => onChange(!checked)} className="flex w-full items-center justify-between gap-6 py-2 text-left">
      <span><span className="block font-semibold">{label}</span>{hint && <span className="block text-sm text-mute">{hint}</span>}</span>
      <span className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${checked ? "bg-pink" : "bg-[#a3979d]"}`}><span className={`absolute left-1 top-1 size-6 rounded-full bg-paper transition-transform ${checked ? "translate-x-6" : ""}`} /></span>
    </button>
  );
}
/** Native dialog: focus trap, Escape and focus return come from the browser. */
export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; if (open && d && !d.open) d.showModal(); if (!open && d?.open) d.close(); }, [open]);
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }} aria-label={title} className="m-auto w-[min(34rem,calc(100vw-1.5rem))] max-h-[calc(100dvh-1.5rem)] rounded-[28px] bg-paper p-0 text-ink">
      {open && <div className="p-6 sm:p-8"><div className="mb-5 flex items-start justify-between gap-4"><h2 className="text-2xl">{title}</h2>
        <button type="button" onClick={onClose} aria-label="Close" className="-mr-2 -mt-2 grid size-11 shrink-0 place-items-center rounded-full hover:bg-pink-soft"><X className="size-5" /></button></div>{children}</div>}
    </dialog>
  );
}
export function Avatar({ photo, name, className = "size-14" }: { photo: string | null; name: string; className?: string }) {
  const [broken, setBroken] = useState(false);
  const src = photoUrl(photo);
  return src && !broken ? <img src={src} alt="" onError={() => setBroken(true)} className={`${className} shrink-0 rounded-full bg-pink-mid object-cover object-[50%_30%]`} />
    : <span aria-hidden className={`${className} grid shrink-0 place-items-center rounded-full bg-pink-mid font-display text-lg font-bold`}>{name.slice(0, 1).toUpperCase()}</span>;
}
export const Empty = ({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) => (
  <div className="mx-auto grid max-w-md justify-items-center gap-4 py-16 text-center"><Mark className="w-28" /><h2 className="mt-2 text-2xl">{title}</h2><p className="text-mute">{children}</p>{action}</div>
);
export const Failed = ({ error, retry }: { error: Error; retry: () => void }) => (
  <Empty title="This didn't load" action={<Button onClick={retry}>Try again</Button>}>{error.message}</Empty>
);
/** Wraps a form action with busy state, a form-level message and per-field messages. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiFailure | null>(null);
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true); setError(null);
    try { await fn(); return true; } catch (e) { setError(e instanceof ApiFailure ? e : new ApiFailure("error", "Something went wrong. Try again.", 0)); return false; } finally { setBusy(false); }
  };
  return { busy, error, run, setError, fieldError: (f: string) => (error?.field?.split(".")[0] === f ? error.message : null) };
}
