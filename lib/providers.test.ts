import { describe, expect, it } from "vitest";
import { MockTextProvider } from "./providers";
import { bookSchema, GenerationSettings } from "./types";

const settings: GenerationSettings = {
  theme: "camping", characterName: "Milo", setting: "a green camp", pageCount: 5,
  readingLevel: "first-reader", maxWords: 6, maxSentences: 1, repeatPhrases: true,
  allowDialogue: false, requiredWords: ["cat", "run", "sun"], sightWords: ["the", "can"],
  wordFamilies: ["-at"], avoidWords: ["scary"], familiarNames: [],
  characterDescription: "Milo has a yellow hoodie and red shoes.", generateImages: false,
};

describe("mock book provider", () => {
  it("returns a schema-valid book with the exact page count", async () => {
    const book = await new MockTextProvider().generateBook(settings);
    expect(bookSchema.safeParse(book).success).toBe(true);
    expect(book.pages).toHaveLength(5);
    expect(book.pages.map(page => page.pageNumber)).toEqual([1, 2, 3, 4, 5]);
  });

  it("does not use avoided words", async () => {
    const book = await new MockTextProvider().generateBook(settings);
    expect(book.pages.map(page => page.text).join(" ").toLowerCase()).not.toContain("scary");
  });
});
