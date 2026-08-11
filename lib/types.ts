import { z } from "zod";

export const readingLevelSchema = z.enum(["first-reader", "growing-reader", "confident-beginner"]);
export type ReadingLevel = z.infer<typeof readingLevelSchema>;

export const bookPageSchema = z.object({
  id: z.string(),
  pageNumber: z.number().int().positive(),
  text: z.string().min(1),
  targetWordsUsed: z.array(z.string()),
  illustrationPrompt: z.string().min(1),
  imageUrl: z.string().optional(),
  referenceImages: z.array(z.string()).optional(),
  illustrationStyle: z.string().optional(),
  illustrationComposition: z.string().optional(),
});

export const bookSchema = z.object({
  id: z.string(),
  title: z.string().min(1),
  readingLevel: readingLevelSchema,
  theme: z.string().min(1),
  characterName: z.string().min(1),
  characterDescription: z.string(),
  targetWords: z.array(z.string()),
  wordFamilies: z.array(z.string()).optional(),
  avoidWords: z.array(z.string()).optional(),
  referenceImages: z.array(z.string()).optional(),
  pages: z.array(bookPageSchema).min(1),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type Book = z.infer<typeof bookSchema>;
export type BookPage = z.infer<typeof bookPageSchema>;

export type StoryAttachment = {
  id: string;
  name: string;
  mimeType: string;
  kind: "image" | "pdf" | "text";
  dataUrl?: string;
  text?: string;
};

export type GenerationSettings = {
  storyPrompt: string;
  title?: string;
  theme: string;
  characterName: string;
  additionalCharacters?: string;
  setting: string;
  pageCount: number;
  lesson?: string;
  readingLevel: ReadingLevel;
  maxWords: number;
  maxSentences: number;
  repeatPhrases: boolean;
  allowDialogue: boolean;
  requiredWords: string[];
  sightWords: string[];
  wordFamilies: string[];
  avoidWords: string[];
  familiarNames: string[];
  characterDescription: string;
  generateImages: boolean;
  storyAttachments?: StoryAttachment[];
};

export type WorksheetType = "trace" | "write" | "match-picture" | "circle-word" | "missing-vowel" | "first-sound" | "last-sound" | "word-family" | "read-draw" | "sentence" | "find-word" | "word-search" | "cut-match";
export type Worksheet = { id: string; title: string; type: WorksheetType; words: string[]; instructions: string; questionCount: number; createdAt: string };
export type WordProgressStatus = "new" | "practising" | "with-help" | "independent";
export type WordProgressRecord = { word: string; status: WordProgressStatus; updatedAt: string };
