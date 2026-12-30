import { useId } from "react";
import { MARK } from "@/lib/mark";

/** The logo. It looks the same on every surface: pink and black with a white edge. */
export function Mark({ className = "", loading = false }: { className?: string; loading?: boolean }) {
  const id = useId().replace(/[^a-z0-9]/gi, "");
  return (
    <svg data-logo viewBox={`0 0 ${MARK.w} ${MARK.h}`} className={`overflow-visible ${loading ? "mark-loading" : ""} ${className}`} aria-hidden="true" fill="none" strokeLinecap="round">
      <defs>
        <clipPath id={`${id}l`}><path d="M-9-9H44V90H-9z" /></clipPath><clipPath id={`${id}r`}><path d="M44-9H99V90H44z" /></clipPath>
        <linearGradient id={`${id}a`} gradientUnits="userSpaceOnUse" x1="10" y1="0" x2="50" y2="74"><stop stopColor={MARK.pink[0]} /><stop offset="1" stopColor={MARK.pink[1]} /></linearGradient>
        <linearGradient id={`${id}b`} gradientUnits="userSpaceOnUse" x1="78" y1="0" x2="40" y2="74"><stop stopColor={MARK.black[0]} /><stop offset="1" stopColor={MARK.black[1]} /></linearGradient>
      </defs>
      {([["l", "a", MARK.left, MARK.shineL], ["r", "b", MARK.right, MARK.shineR]] as const).map(([side, fill, d, shine]) => (
        <g key={side} className={`mark-${side}`}><g clipPath={`url(#${id}${side})`}><path d={d} stroke="#fff" strokeWidth={MARK.edge} /><path d={d} stroke={`url(#${id}${fill})`} strokeWidth={MARK.stroke} /></g><path d={shine} stroke="#fff" strokeOpacity=".75" strokeWidth="4.500" /></g>))}
    </svg>
  );
}
export const Logo = ({ className = "" }: { className?: string }) => (
  <span className={`inline-flex items-center gap-2.5 font-display text-xl font-bold tracking-tight ${className}`}><Mark className="w-9" />OfficeCrush</span>
);
export const Loading = ({ label = "Loading" }: { label?: string }) => (
  <div role="status" className="grid min-h-64 place-items-center"><Mark loading className="w-16" /><span className="sr-only">{label}</span></div>
);
