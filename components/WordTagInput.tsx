"use client";

import { KeyboardEvent, useState } from "react";
import { X } from "lucide-react";
import { cn } from "./ui";

export function WordTagInput({ value, onChange, placeholder = "Type a word, then press Enter", label }: { value: string[]; onChange: (words: string[]) => void; placeholder?: string; label: string }) {
  const [draft, setDraft] = useState("");
  const add = (input: string) => {
    const incoming = input.split(/[,\n]/).map(x => x.trim().toLowerCase()).filter(Boolean);
    if (!incoming.length) return;
    onChange([...new Set([...value, ...incoming])]); setDraft("");
  };
  const keyDown = (e: KeyboardEvent<HTMLInputElement>) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(draft); } if (e.key === "Backspace" && !draft && value.length) onChange(value.slice(0, -1)); };
  return <div><div className="flex min-h-12 flex-wrap items-center gap-2 rounded-2xl border-2 border-[#dce8e7] bg-white px-3 py-2 focus-within:border-navy">
    {value.map(word => <span key={word} className="inline-flex items-center gap-1 rounded-full bg-sky/60 px-3 py-1.5 text-sm font-bold text-navy"><span contentEditable suppressContentEditableWarning onBlur={e => onChange(value.map(w => w === word ? e.currentTarget.textContent?.trim().toLowerCase() || w : w))}>{word}</span><button type="button" aria-label={`Remove ${word}`} onClick={() => onChange(value.filter(w => w !== word))}><X className="h-3.5 w-3.5" /></button></span>)}
    <input aria-label={label} value={draft} onChange={e => setDraft(e.target.value)} onKeyDown={keyDown} onBlur={() => add(draft)} onPaste={e => { if (e.clipboardData.getData("text").includes(",")) { e.preventDefault(); add(e.clipboardData.getData("text")); } }} placeholder={value.length ? "Add another…" : placeholder} className={cn("min-w-40 flex-1 bg-transparent px-1 py-1.5 text-sm outline-none")} />
  </div><p className="mt-1.5 text-right text-xs text-slate-500">{value.length} {value.length === 1 ? "word" : "words"}</p></div>;
}
