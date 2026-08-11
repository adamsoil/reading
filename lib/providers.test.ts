import { describe, expect, it } from "vitest";
import { MockTextProvider, OpenAIImageProvider, OpenAITextProvider } from "./providers";
import { bookSchema, GenerationSettings } from "./types";

const settings: GenerationSettings = {
  storyPrompt: "Milo helps a lost kitten find its family in the park.",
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

describe("AI image provider", () => {
  it("sends prompt, quality, and references to the secure site endpoint", async () => {
    const originalFetch = globalThis.fetch;
    let requestBody: Record<string, unknown> = {};
    globalThis.fetch = async (_input, init) => {
      requestBody = JSON.parse(String(init?.body));
      return new Response(JSON.stringify({ imageUrl: "data:image/jpeg;base64,abc" }), { status: 200 });
    };
    try {
      const result = await new OpenAIImageProvider().generateImage("A fox reading", 2, { quality: "medium", referenceImages: ["data:image/jpeg;base64,ref"] });
      expect(result).toBe("data:image/jpeg;base64,abc");
      expect(requestBody).toMatchObject({ prompt: "A fox reading", pageNumber: 2, quality: "medium" });
      expect(requestBody.referenceImages).toHaveLength(1);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("shows the safe server error", async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => new Response(JSON.stringify({ error: "Check API access." }), { status: 502 });
    try {
      await expect(new OpenAIImageProvider().generateImage("A fox reading", 2)).rejects.toThrow("Check API access.");
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});

describe("AI story provider", () => {
  it("turns the structured story response into an editable book", async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => new Response(JSON.stringify({ story: {
      title: "Milo Helps",
      theme: "kindness",
      characterName: "Milo",
      characterDescription: "Milo is a small brown bear in a yellow hoodie and red shoes.",
      pages: Array.from({ length: 5 }, (_, index) => ({ text: `Milo can help ${index + 1}.`, illustrationPrompt: `Milo helps in scene ${index + 1}.` })),
    } }), { status: 200 });
    try {
      const book = await new OpenAITextProvider().generateBook(settings);
      expect(book.title).toBe("Milo Helps");
      expect(book.theme).toBe("kindness");
      expect(book.characterDescription).toContain("small brown bear");
      expect(book.pages).toHaveLength(5);
      expect(book.pages[0].illustrationPrompt).toContain("scene 1");
      expect(bookSchema.safeParse(book).success).toBe(true);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("keeps uploaded pictures as book references for every illustration", async () => {
    const originalFetch = globalThis.fetch;
    const imageReference = "data:image/jpeg;base64,reference";
    const imageCalls: Array<Record<string, unknown>> = [];
    globalThis.fetch = async (input, init) => {
      if (String(input) === "/api/stories") return new Response(JSON.stringify({ story: {
        title: "Picture Story", theme: "family", characterName: "Milo", characterDescription: "Milo wears a yellow hoodie.",
        pages: Array.from({ length: 5 }, (_, index) => ({ text: `Milo can help ${index + 1}.`, illustrationPrompt: `Scene ${index + 1}.` })),
      } }), { status: 200 });
      imageCalls.push(JSON.parse(String(init?.body)));
      return new Response(JSON.stringify({ imageUrl: "data:image/jpeg;base64,result" }), { status: 200 });
    };
    try {
      const book = await new OpenAITextProvider().generateBook({ ...settings, generateImages: true, storyAttachments: [{ id: "one", name: "milo.jpg", mimeType: "image/jpeg", kind: "image", dataUrl: imageReference }] });
      expect(book.referenceImages).toEqual([imageReference]);
      expect(imageCalls).toHaveLength(5);
      expect(imageCalls.every(call => (call.referenceImages as string[])[0] === imageReference)).toBe(true);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
