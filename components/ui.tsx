"use client";

import { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from "react";
import { LoaderCircle } from "lucide-react";

export const cn = (...classes: Array<string | false | null | undefined>) => classes.filter(Boolean).join(" ");

export function Button({ className, variant = "primary", loading, children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" | "danger" | "dark"; loading?: boolean }) {
  const styles = { primary: "bg-coral text-white hover:bg-[#ef6d59] shadow-sm", secondary: "bg-white text-navy border-2 border-[#d8e6e6] hover:border-navy/30", ghost: "text-navy hover:bg-navy/5", danger: "bg-red-50 text-red-700 hover:bg-red-100", dark: "bg-navy text-white hover:bg-[#103a4c]" };
  return <button className={cn("inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl px-4 py-2.5 font-bold transition disabled:cursor-not-allowed disabled:opacity-50", styles[variant], className)} disabled={loading || props.disabled} {...props}>{loading && <LoaderCircle className="h-4 w-4 animate-spin" />}{children}</button>;
}

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) {
  return <label className="block"><span className="mb-1.5 block text-sm font-extrabold text-navy">{label}</span>{children}{hint && !error && <span className="mt-1.5 block text-xs text-slate-500">{hint}</span>}{error && <span className="mt-1.5 block text-xs font-semibold text-red-600">{error}</span>}</label>;
}

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn("min-h-12 w-full rounded-2xl border-2 border-[#dce8e7] bg-white px-4 text-ink placeholder:text-slate-400 hover:border-[#bdd8d8] focus:border-navy focus:outline-none", className)} {...props} />;
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("rounded-[1.6rem] border border-[#e4ece8] bg-white shadow-soft", className)}>{children}</div>;
}

export function Pill({ children, tone = "blue" }: { children: ReactNode; tone?: "blue" | "green" | "yellow" | "coral" }) {
  const colors = { blue: "bg-sky/65 text-[#24576a]", green: "bg-mint/70 text-[#2d6343]", yellow: "bg-sun/45 text-[#725613]", coral: "bg-[#ffe0da] text-[#8b3a2f]" };
  return <span className={cn("inline-flex items-center rounded-full px-2.5 py-1 text-xs font-extrabold", colors[tone])}>{children}</span>;
}

export function EmptyState({ icon, title, text, action }: { icon: ReactNode; title: string; text: string; action?: ReactNode }) {
  return <div className="flex min-h-56 flex-col items-center justify-center rounded-[1.6rem] border-2 border-dashed border-[#ccdedc] bg-white/50 p-8 text-center"><div className="mb-3 rounded-2xl bg-sky/50 p-3 text-navy">{icon}</div><h3 className="font-extrabold text-navy">{title}</h3><p className="mt-1 max-w-sm text-sm text-slate-500">{text}</p>{action && <div className="mt-4">{action}</div>}</div>;
}
