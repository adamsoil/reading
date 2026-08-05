import { bookSchema, Book, GenerationSettings } from "./types";
import { wordFamilies } from "./data";

export interface TextGenerationProvider { generateBook(settings: GenerationSettings, onProgress?: (message: string) => void): Promise<Book> }
export interface ImageGenerationProvider { generateImage(prompt: string, pageNumber: number): Promise<string> }

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
const uid = () => typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2);
const escapeSvg = (text: string) => text.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" }[c]!));

export class MockImageProvider implements ImageGenerationProvider {
  async generateImage(prompt: string, pageNumber: number) {
    await delay(220);
    const palettes = [["#cceaf3", "#fff0b8"], ["#cdebd7", "#ffd5cb"], ["#e5dcff", "#cceaf3"], ["#ffe2ae", "#d5f1dd"]];
    const [a, b] = palettes[(pageNumber - 1) % palettes.length];
    const objects = ["🌈", "⭐", "🐾", "🌻", "☁️", "🪁"];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="650" viewBox="0 0 1000 650"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="1000" height="650" rx="48" fill="url(#g)"/><circle cx="160" cy="120" r="75" fill="#fff" opacity=".48"/><circle cx="840" cy="500" r="125" fill="#fff" opacity=".3"/><path d="M0 520 Q230 410 480 525 T1000 490 V650 H0Z" fill="#4ca778" opacity=".35"/><text x="500" y="380" text-anchor="middle" font-size="220">${objects[(pageNumber - 1) % objects.length]}</text><title>${escapeSvg(prompt)}</title></svg>`;
    return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
  }
}

const sentenceTemplates = [
  (n: string, w: string) => `${n} can see the ${w}.`,
  (n: string, w: string) => `${n} has a ${w}.`,
  (n: string, w: string) => `The ${w} can hop.`,
  (n: string, w: string) => `${n} and the ${w} have fun.`,
  (n: string, w: string) => `Look at the ${w}!`,
  (n: string, w: string) => `${n} helps the ${w}.`,
  (n: string, w: string) => `The ${w} is safe at last.`,
  (n: string, w: string) => `${n} smiles at the ${w}.`,
];

const actionWords = new Set(["run", "hop", "jog", "sit", "dig", "dip", "sip", "tap", "nap", "cut", "hug", "win"]);
const pageSentence = (name: string, word: string, index: number) => actionWords.has(word.toLowerCase())
  ? (index % 2 ? `${name} can ${word}.` : `Look! ${name} can ${word}.`)
  : sentenceTemplates[index % sentenceTemplates.length](name, word);

export class MockTextProvider implements TextGenerationProvider {
  constructor(private imageProvider: ImageGenerationProvider = new MockImageProvider()) {}
  async generateBook(s: GenerationSettings, onProgress?: (message: string) => void) {
    onProgress?.("Writing your story…"); await delay(450);
    const familyWords = s.wordFamilies.flatMap(f => wordFamilies[f] ?? []);
    const pool = [...new Set([...s.requiredWords, ...familyWords, ...s.sightWords, "sun", "map", "fun"])].filter(w => !s.avoidWords.includes(w.toLowerCase()));
    const title = s.title?.trim() || `${s.characterName} and the ${s.theme.replace(/^./, c => c.toUpperCase())} Day`;
    const id = uid();
    const pages = Array.from({ length: s.pageCount }, (_, i) => {
      const primary = pool[i % pool.length] || "sun";
      const extra = pool[(i + 1) % pool.length];
      let text = pageSentence(s.characterName, primary, i);
      if (s.readingLevel !== "first-reader" && i > 0 && i < s.pageCount - 1) text += ` It is ${extra === primary ? "big" : extra}.`;
      const words = text.split(/\s+/).slice(0, s.maxWords).join(" ").replace(/[,;:]$/, "") + (/[.!?]$/.test(text.split(/\s+/).slice(0, s.maxWords).join(" ")) ? "" : ".");
      return { id: uid(), pageNumber: i + 1, text: words, targetWordsUsed: s.requiredWords.filter(w => words.toLowerCase().includes(w.toLowerCase())), illustrationPrompt: `${s.characterDescription}. Page ${i + 1}: ${words} Set in ${s.setting || s.theme}. Warm colourful children's picture-book illustration, clear composition, no text, no logos, no trademarks, no frightening imagery.` };
    });
    const now = new Date().toISOString();
    const draft: Book = { id, title, readingLevel: s.readingLevel, theme: s.theme, characterName: s.characterName, characterDescription: s.characterDescription, targetWords: s.requiredWords, pages, createdAt: now, updatedAt: now };
    const validated = bookSchema.parse(draft);
    if (s.generateImages) {
      for (const page of validated.pages) {
        onProgress?.(`Creating page ${page.pageNumber} illustration…`);
        try { page.imageUrl = await this.imageProvider.generateImage(page.illustrationPrompt, page.pageNumber); } catch { /* text still succeeds */ }
      }
    }
    onProgress?.("Finishing your book…"); await delay(180);
    return validated;
  }
}

// Swap these constructors for real API-backed implementations. Keep provider
// responses behind bookSchema validation so malformed model output cannot enter the editor.
export const textProvider: TextGenerationProvider = new MockTextProvider();
export const imageProvider: ImageGenerationProvider = new MockImageProvider();
