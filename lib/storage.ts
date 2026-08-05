import { Book, WordProgressRecord } from "./types";
import { seedBooks } from "./data";

const BOOKS_KEY = "mfrb-books-v1";
const WORDS_KEY = "mfrb-word-progress-v1";

export function loadBooks(): Book[] {
  if (typeof window === "undefined") return [];
  try { const raw = localStorage.getItem(BOOKS_KEY); return raw ? JSON.parse(raw) : seedBooks; } catch { return seedBooks; }
}
export function saveBooks(books: Book[]) {
  try { localStorage.setItem(BOOKS_KEY, JSON.stringify(books)); } catch { throw new Error("Your browser storage is full. Try deleting an older book or removing uploaded images."); }
}
export function loadWordProgress(): WordProgressRecord[] {
  if (typeof window === "undefined") return [];
  try { return JSON.parse(localStorage.getItem(WORDS_KEY) || "[]"); } catch { return []; }
}
export function saveWordProgress(records: WordProgressRecord[]) { localStorage.setItem(WORDS_KEY, JSON.stringify(records)); }
