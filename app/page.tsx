"use client";

import { useEffect, useState } from "react";
import { Book, GenerationSettings, WordProgressRecord } from "@/lib/types";
import { loadBooks, loadWordProgress, saveBooks, saveWordProgress } from "@/lib/storage";
import { textProvider } from "@/lib/providers";
import { Dashboard } from "@/components/Dashboard";
import { BookWizard } from "@/components/BookWizard";
import { BookEditor } from "@/components/BookEditor";
import { WorksheetCreator } from "@/components/WorksheetCreator";
import { WordProgress } from "@/components/WordProgress";
import { Card } from "@/components/ui";
import { LoaderCircle } from "lucide-react";

type View = "home" | "create" | "edit" | "worksheet" | "practice";

export default function Home() {
  const [hydrated, setHydrated] = useState(false); const [books, setBooks] = useState<Book[]>([]); const [view, setView] = useState<View>("home"); const [current, setCurrent] = useState<Book | null>(null); const [progress, setProgress] = useState(""); const [error, setError] = useState(""); const [records, setRecords] = useState<WordProgressRecord[]>([]);
  useEffect(() => { setBooks(loadBooks()); setRecords(loadWordProgress()); setHydrated(true); }, []);
  const persist = (next: Book[]) => { setBooks(next); try { saveBooks(next); setError(""); } catch (e) { setError(e instanceof Error ? e.message : "This book could not be saved."); } };
  const generate = async (settings: GenerationSettings) => { setError(""); setProgress("Getting ready…"); try { const book = await textProvider.generateBook(settings, setProgress); persist([book, ...books]); setCurrent(book); setProgress(""); setView("edit"); } catch (error) { setProgress(""); setError(error instanceof Error ? error.message : "We couldn’t create the story this time. Your choices are still here—please try again."); } };
  const save = (book: Book) => { persist(books.some(b => b.id === book.id) ? books.map(b => b.id === book.id ? book : b) : [book, ...books]); setCurrent(book); };
  const duplicate = (book: Book) => { const now = new Date().toISOString(); const copy = { ...book, id: crypto.randomUUID(), title: `${book.title} (copy)`, createdAt: now, updatedAt: now, pages: book.pages.map(p => ({ ...p, id: crypto.randomUUID() })) }; persist([copy, ...books]); };
  const remove = (book: Book) => { if (confirm(`Delete “${book.title}”? This cannot be undone.`)) persist(books.filter(b => b.id !== book.id)); };
  const rename = (book: Book) => { const title = prompt("New book title", book.title)?.trim(); if (title) save({ ...book, title }); };
  const setWordRecords = (next: WordProgressRecord[]) => { setRecords(next); try { saveWordProgress(next); } catch { setError("Word progress could not be saved in this browser."); } };
  if (!hydrated) return <div className="flex min-h-screen items-center justify-center"><LoaderCircle className="h-8 w-8 animate-spin text-coral" /><span className="ml-3 font-bold text-navy">Opening your bookshelf…</span></div>;
  return <>{error && <div role="alert" className="fixed left-1/2 top-4 z-[70] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 rounded-2xl bg-red-700 px-5 py-3 text-center text-sm font-bold text-white shadow-xl">{error}</div>}
    {view === "home" && <Dashboard books={books} onCreate={() => setView("create")} onWorksheet={() => setView("worksheet")} onOpen={b => { setCurrent(b); setView("edit"); }} onDuplicate={duplicate} onDelete={remove} onRename={rename} onPractice={() => setView("practice")} />}
    {view === "create" && <BookWizard onCancel={() => setView("home")} onGenerate={generate} />}
    {view === "edit" && current && <BookEditor initialBook={books.find(b => b.id === current.id) || current} onBack={() => setView("home")} onSave={save} />}
    {view === "worksheet" && <WorksheetCreator initialWords={books[0]?.targetWords} onBack={() => setView("home")} />}
    {view === "practice" && <WordProgress books={books} records={records} onChange={setWordRecords} onBack={() => setView("home")} />}
    {progress && <div className="fixed inset-0 z-[80] flex items-center justify-center bg-navy/55 p-4 backdrop-blur-sm"><Card className="w-full max-w-md p-8 text-center"><div className="mx-auto flex h-16 w-16 items-center justify-center rounded-[1.4rem] bg-sun/55"><LoaderCircle className="h-8 w-8 animate-spin text-navy" /></div><h2 className="mt-5 text-2xl font-black text-navy">Making your AI book</h2><p className="mt-2 font-bold text-slate-600">{progress}</p><div className="mx-auto mt-5 h-2 max-w-xs overflow-hidden rounded-full bg-slate-100"><div className="h-full w-2/3 animate-pulse rounded-full bg-coral" /></div><p className="mt-5 text-xs text-slate-500">The story is written first, then pictures are created page by page. If one picture fails, the editable story will still open.</p></Card></div>}
  </>;
}
