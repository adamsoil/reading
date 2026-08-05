import { Book, ReadingLevel } from "./types";

export const themes = [
  ["animals", "🐾"], ["space", "🚀"], ["camping", "⛺"], ["dinosaurs", "🦕"],
  ["school", "🎒"], ["trucks", "🚚"], ["pirates", "🏴‍☠️"], ["family", "🏡"],
  ["bedtime", "🌙"], ["sports", "⚽"], ["superheroes", "⚡"], ["amusement park", "🎡"],
] as const;

export const sightWords = ["the", "is", "I", "see", "my", "said", "look", "can", "we", "go", "to", "and"];
export const wordFamilies: Record<string, string[]> = {
  "-at": ["cat", "bat", "hat", "mat", "rat", "sat"], "-an": ["can", "fan", "man", "pan", "ran", "tan"],
  "-ap": ["cap", "map", "nap", "tap"], "-ad": ["bad", "dad", "had", "mad", "sad"],
  "-ag": ["bag", "rag", "tag", "wag"], "-am": ["ham", "jam", "ram"],
  "-et": ["get", "jet", "let", "net", "pet", "wet"], "-en": ["den", "hen", "men", "pen", "ten"],
  "-ed": ["bed", "fed", "red"], "-ig": ["big", "dig", "fig", "pig", "wig"],
  "-in": ["bin", "fin", "pin", "tin", "win"], "-ip": ["dip", "hip", "lip", "rip", "sip", "tip"],
  "-it": ["bit", "fit", "hit", "kit", "pit", "sit"], "-og": ["dog", "fog", "hog", "jog", "log"],
  "-op": ["hop", "mop", "pop", "top"], "-ot": ["cot", "dot", "hot", "lot", "not", "pot"],
  "-ug": ["bug", "dug", "hug", "jug", "mug", "rug"], "-un": ["bun", "fun", "run", "sun"],
  "-ut": ["but", "cut", "hut", "nut"],
};

export const levelInfo: Record<ReadingLevel, { label: string; words: string; description: string; maxWords: number; maxSentences: number }> = {
  "first-reader": { label: "First Reader", words: "3–6 words per page", description: "One tiny, repeatable sentence.", maxWords: 6, maxSentences: 1 },
  "growing-reader": { label: "Growing Reader", words: "5–10 words per page", description: "One or two simple sentences.", maxWords: 10, maxSentences: 2 },
  "confident-beginner": { label: "Confident Beginner", words: "8–18 words per page", description: "A little more detail and variety.", maxWords: 18, maxSentences: 3 },
};

const svg = (emoji: string, a: string, b: string) => `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 520"><defs><linearGradient id="g"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="800" height="520" rx="36" fill="url(#g)"/><circle cx="120" cy="90" r="50" fill="#fff" opacity=".45"/><circle cx="700" cy="410" r="95" fill="#fff" opacity=".32"/><text x="400" y="315" text-anchor="middle" font-size="190">${emoji}</text></svg>`)}`;

const seed = (title: string, theme: string, characterName: string, readingLevel: ReadingLevel, texts: string[], emoji: string, words: string[]): Book => ({
  id: `seed-${title.toLowerCase().replaceAll(" ", "-")}`, title, theme, characterName,
  characterDescription: `${characterName} is a friendly child in a bright yellow top and blue shoes.`, readingLevel, targetWords: words,
  createdAt: new Date(2025, 0, texts.length).toISOString(), updatedAt: new Date(2025, 0, texts.length).toISOString(),
  pages: texts.map((text, i) => ({ id: `seed-${title}-${i}`, pageNumber: i + 1, text, targetWordsUsed: words.filter(w => text.toLowerCase().includes(w)), illustrationPrompt: `${characterName}, ${theme}, cheerful storybook art`, imageUrl: svg(emoji, i % 2 ? "#cdebd7" : "#cceaf3", i % 2 ? "#fff2bd" : "#ffd6ce") })),
});

export const seedBooks: Book[] = [
  seed("Sam and the Red Van", "trucks", "Sam", "first-reader", ["Sam has a red van.", "The van can go.", "Sam puts in a bag.", "Sam and the van go!"], "🚐", ["Sam", "red", "van", "can", "bag"]),
  seed("The Cat in the Hat Hut", "animals", "Kit", "growing-reader", ["Kit the cat had a hat.", "Kit sat by a small hut.", "The hat fell on the mat.", "Kit got the hat and had a nap."], "🐈", ["cat", "hat", "hut", "sat", "mat", "nap"]),
  seed("Milo and the Big Bug", "camping", "Milo", "growing-reader", ["Milo saw a big bug.", "The bug sat on a mug.", "Milo let the bug hop.", "The bug went home. Milo had fun."], "🐞", ["big", "bug", "mug", "hop", "fun"]),
];
