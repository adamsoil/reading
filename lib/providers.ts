import { bookSchema, Book, GenerationSettings } from "./types";
import { wordFamilies } from "./data";

export interface TextGenerationProvider { generateBook(settings: GenerationSettings, onProgress?: (message: string) => void): Promise<Book> }
export type IllustrationOptions = { style?: string; composition?: string; referenceImages?: string[]; quality?: "low" | "medium" };
export interface ImageGenerationProvider { generateImage(prompt: string, pageNumber: number, options?: IllustrationOptions): Promise<string> }

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
const uid = () => typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2);
const escapeSvg = (text: string) => text.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" }[c]!));
const uniqueWords = (words: string[]) => [...new Set(words.map(word => word.trim().toLowerCase()).filter(Boolean))];

export async function rewritePageWithCvc(book: Book, pageIndex: number, words: string[]) {
  const response = await fetch("/api/rewrite-page", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      title: book.title,
      theme: book.theme,
      characterName: book.characterName,
      pageIndex,
      pages: book.pages.map(page => page.text),
      words: uniqueWords(words),
      avoidWords: book.avoidWords || [],
    }),
  });
  const result = await response.json().catch(() => ({})) as { text?: string; error?: string };
  if (!response.ok || !result.text?.trim()) throw new Error(result.error || "This page could not be rewritten.");
  return result.text.trim();
}

export class MockImageProvider implements ImageGenerationProvider {
  async generateImage(prompt: string, pageNumber: number, options?: IllustrationOptions) {
    await delay(220);
    if (typeof document !== "undefined") {
      return createPromptComposition(prompt, options?.referenceImages || [], pageNumber, options?.style || "storybook-watercolor", options?.composition || "wide-scene");
    }
    const palettes = [["#cceaf3", "#fff0b8"], ["#cdebd7", "#ffd5cb"], ["#e5dcff", "#cceaf3"], ["#ffe2ae", "#d5f1dd"]];
    const [a, b] = palettes[(pageNumber - 1) % palettes.length];
    const objects = ["🌈", "⭐", "🐾", "🌻", "☁️", "🪁"];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="650" viewBox="0 0 1000 650"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="1000" height="650" rx="48" fill="url(#g)"/><circle cx="160" cy="120" r="75" fill="#fff" opacity=".48"/><circle cx="840" cy="500" r="125" fill="#fff" opacity=".3"/><path d="M0 520 Q230 410 480 525 T1000 490 V650 H0Z" fill="#4ca778" opacity=".35"/><text x="500" y="380" text-anchor="middle" font-size="220">${objects[(pageNumber - 1) % objects.length]}</text><title>${escapeSvg(prompt)}</title></svg>`;
    return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
  }
}

export class OpenAIImageProvider implements ImageGenerationProvider {
  async generateImage(prompt: string, pageNumber: number, options?: IllustrationOptions) {
    const response = await fetch("/api/illustrations", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        prompt,
        pageNumber,
        quality: options?.quality || "low",
        referenceImages: options?.referenceImages || [],
      }),
    });
    const result = await response.json().catch(() => ({})) as { imageUrl?: string; error?: string };
    if (!response.ok || !result.imageUrl) throw new Error(result.error || "The AI illustrator could not create this picture.");
    return result.imageUrl;
  }
}

export class OpenAITextProvider implements TextGenerationProvider {
  constructor(private images: ImageGenerationProvider = new OpenAIImageProvider()) {}

  async generateBook(settings: GenerationSettings, onProgress?: (message: string) => void) {
    onProgress?.("Writing your story with AI…");
    const response = await fetch("/api/stories", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(settings),
    });
    const result = await response.json().catch(() => ({})) as {
      story?: {
        title?: string;
        theme?: string;
        characterName?: string;
        characterDescription?: string;
        pages?: Array<{ text?: string; illustrationPrompt?: string }>;
      };
      error?: string;
    };
    if (!response.ok || !result.story?.pages?.length) throw new Error(result.error || "The AI story writer could not create this book.");

    const now = new Date().toISOString();
    const familyWords = settings.wordFamilies.flatMap(family => wordFamilies[family] || []);
    const avoid = new Set(settings.avoidWords.map(word => word.toLowerCase()));
    const targetWords = uniqueWords([...settings.requiredWords, ...familyWords]).filter(word => !avoid.has(word));
    const draft: Book = {
      id: uid(),
      title: result.story.title?.trim() || settings.title?.trim() || `${settings.characterName}'s Story`,
      readingLevel: settings.readingLevel,
      theme: result.story.theme?.trim() || settings.theme,
      characterName: result.story.characterName?.trim() || settings.characterName,
      characterDescription: result.story.characterDescription?.trim() || settings.characterDescription,
      targetWords,
      wordFamilies: settings.wordFamilies,
      avoidWords: settings.avoidWords,
      referenceImages: (settings.storyAttachments || []).filter(attachment => attachment.kind === "image" && attachment.dataUrl).map(attachment => attachment.dataUrl!),
      pages: result.story.pages.slice(0, settings.pageCount).map((page, index) => {
        const text = page.text?.trim() || `${settings.characterName} has a happy day.`;
        return {
          id: uid(),
          pageNumber: index + 1,
          text,
          targetWordsUsed: targetWords.filter(word => new RegExp(`\\b${word.replace(/[.*+?^${}()|[\\]\\]/g, "\\$&")}\\b`, "i").test(text)),
          illustrationPrompt: page.illustrationPrompt?.trim() || `${settings.characterDescription}. ${text} Set in ${settings.setting}. Children's picture-book illustration, no text or logos.`,
        };
      }),
      createdAt: now,
      updatedAt: now,
    };
    const book = bookSchema.parse(draft);
    if (settings.generateImages) {
      for (const page of book.pages) {
        onProgress?.(`Illustrating page ${page.pageNumber} of ${book.pages.length} with AI…`);
        try { page.imageUrl = await this.images.generateImage(page.illustrationPrompt, page.pageNumber, { quality: "low", referenceImages: book.referenceImages }); }
        catch { /* Keep the finished story when one image fails. */ }
      }
    }
    onProgress?.("Finishing your book…");
    return book;
  }
}

const loadBrowserImage = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => {
  const img = new Image(); img.onload = () => resolve(img); img.onerror = reject; img.src = src;
});

async function createPromptComposition(prompt: string, references: string[], pageNumber: number, style: string, composition: string) {
  const canvas = document.createElement("canvas"); canvas.width = 1200; canvas.height = 800;
  const ctx = canvas.getContext("2d"); if (!ctx) return references[0];
  const palettes = [["#cceaf3", "#fff0b8"], ["#cdebd7", "#ffd5cb"], ["#e5dcff", "#cceaf3"], ["#ffe2ae", "#d5f1dd"]];
  const promptHash = [...prompt].reduce((total, character) => total + character.charCodeAt(0), 0);
  const variation = Math.floor(Date.now() / 100) % palettes.length;
  const [a, b] = palettes[(promptHash + pageNumber + variation) % palettes.length];
  const gradient = ctx.createLinearGradient(0, 0, 1200, 800); gradient.addColorStop(0, a); gradient.addColorStop(1, b); ctx.fillStyle = gradient; ctx.fillRect(0, 0, 1200, 800);
  ctx.globalAlpha = .22; ctx.fillStyle = style.includes("paper") ? "#ff806c" : "#ffffff"; ctx.beginPath(); ctx.arc(1050, 120, 180, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(130, 710, 230, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
  const images = await Promise.all(references.slice(0, 4).map(loadBrowserImage));
  if (images.length) {
    const main = images[0]; const close = composition === "close-up"; const x = composition === "character-right" ? 510 : 70; const y = close ? 55 : 100; const w = close ? 1080 : 720; const h = close ? 690 : 600;
    ctx.save(); roundedRect(ctx, x, y, w, h, 54); ctx.clip(); drawCover(ctx, main, x, y, w, h); ctx.restore();
    ctx.strokeStyle = "rgba(255,255,255,.88)"; ctx.lineWidth = 18; roundedRect(ctx, x, y, w, h, 54); ctx.stroke();
    images.slice(1).forEach((img, index) => { const size = 185; const cx = composition === "character-right" ? 155 + index * 205 : 895 + (index % 2) * 205; const cy = 205 + Math.floor(index / 2) * 235; ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, size / 2, 0, Math.PI * 2); ctx.clip(); drawCover(ctx, img, cx - size / 2, cy - size / 2, size, size); ctx.restore(); ctx.strokeStyle = "white"; ctx.lineWidth = 12; ctx.beginPath(); ctx.arc(cx, cy, size / 2, 0, Math.PI * 2); ctx.stroke(); });
  } else {
    drawPromptScene(ctx, prompt, style, composition, promptHash + variation);
  }
  ctx.globalAlpha = style.includes("watercolor") ? .12 : style.includes("pencil") ? .07 : 0; ctx.fillStyle = "#ffffff"; for (let i = 0; i < 180; i++) ctx.fillRect((i * 83) % 1200, (i * 47) % 800, 3, 3); ctx.globalAlpha = 1;
  return canvas.toDataURL("image/jpeg", .9);
}

function drawPromptScene(ctx: CanvasRenderingContext2D, prompt: string, style: string, composition: string, seed: number) {
  const lower = prompt.toLowerCase();
  const objects: Array<[string[], string]> = [[ ["cat", "kitten"], "🐈" ], [["dog", "puppy"], "🐕"], [["bug", "ladybug"], "🐞"], [["van", "truck", "car"], "🚐"], [["space", "rocket", "moon"], "🚀"], [["dinosaur"], "🦕"], [["camp", "tent"], "⛺"], [["pirate", "ship"], "⛵"], [["ball", "soccer", "sport"], "⚽"], [["bed", "night", "stars"], "🌙"], [["school", "classroom"], "🎒"], [["rainbow"], "🌈"], [["sun"], "☀️"]];
  const found = objects.filter(([words]) => words.some(word => lower.includes(word))).map(([, icon]) => icon);
  const icons = found.length ? found.slice(0, 3) : ["🧒", "⭐"];
  ctx.fillStyle = "rgba(67,145,99,.28)"; ctx.beginPath(); ctx.moveTo(0, 610); ctx.quadraticCurveTo(320, 500, 600, 625); ctx.quadraticCurveTo(920, 710, 1200, 565); ctx.lineTo(1200, 800); ctx.lineTo(0, 800); ctx.closePath(); ctx.fill();
  const characterX = composition === "character-right" ? 850 : composition === "character-left" ? 260 : 515;
  const baseSize = composition === "close-up" ? 300 : 220;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  icons.forEach((icon, index) => { const x = characterX + (index - (icons.length - 1) / 2) * (composition === "close-up" ? 260 : 285); const y = 410 + ((seed + index) % 3 - 1) * 48; ctx.save(); ctx.shadowColor = "rgba(23,70,91,.18)"; ctx.shadowBlur = 30; ctx.shadowOffsetY = 18; ctx.font = `${baseSize - index * 18}px Apple Color Emoji, Segoe UI Emoji`; ctx.fillText(icon, x, y); ctx.restore(); });
  if (style === "paper-cut") { ctx.strokeStyle = "rgba(255,255,255,.8)"; ctx.lineWidth = 12; ctx.setLineDash([28, 18]); ctx.beginPath(); ctx.arc(1020, 165, 100, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); }
  if (style === "bold-cartoon") { ctx.strokeStyle = "rgba(23,70,91,.32)"; ctx.lineWidth = 14; roundedRect(ctx, 45, 45, 1110, 710, 52); ctx.stroke(); }
  if (lower.includes("night") || lower.includes("stars")) { ctx.fillStyle = "rgba(23,70,91,.22)"; ctx.fillRect(0, 0, 1200, 800); ctx.font = "74px Apple Color Emoji, Segoe UI Emoji"; ctx.fillText("✨", 1010, 150); }
}

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) {
  ctx.beginPath(); ctx.roundRect(x, y, width, height, radius);
}

function drawCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, width: number, height: number) {
  const scale = Math.max(width / img.width, height / img.height); const sw = width / scale; const sh = height / scale;
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, width, height);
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
    const referenceImages = (s.storyAttachments || []).filter(attachment => attachment.kind === "image" && attachment.dataUrl).map(attachment => attachment.dataUrl!);
    const draft: Book = { id, title, readingLevel: s.readingLevel, theme: s.theme, characterName: s.characterName, characterDescription: s.characterDescription, targetWords: s.requiredWords, referenceImages, pages, createdAt: now, updatedAt: now };
    const validated = bookSchema.parse(draft);
    if (s.generateImages) {
      for (const page of validated.pages) {
        onProgress?.(`Creating page ${page.pageNumber} illustration…`);
        try { page.imageUrl = await this.imageProvider.generateImage(page.illustrationPrompt, page.pageNumber, { referenceImages }); } catch { /* text still succeeds */ }
      }
    }
    onProgress?.("Finishing your book…"); await delay(180);
    return validated;
  }
}

export const textProvider: TextGenerationProvider = new OpenAITextProvider();
export const imageProvider: ImageGenerationProvider = new OpenAIImageProvider();
