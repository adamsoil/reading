import { handleImageOptimization, DEFAULT_DEVICE_SIZES, DEFAULT_IMAGE_SIZES } from "vinext/server/image-optimization";
import handler from "vinext/server/app-router-entry";

interface Env {
  OPENAI_API_KEY?: string;
  ASSETS: { fetch(request: Request): Promise<Response> };
  IMAGES: {
    input(stream: ReadableStream): {
      transform(options: Record<string, unknown>): {
        output(options: { format: string; quality: number }): Promise<{ response(): Response }>;
      };
    };
  };
}

type IllustrationRequest = {
  prompt?: string;
  quality?: "low" | "medium";
  referenceImages?: string[];
};

type StoryRequest = {
  storyPrompt?: string;
  title?: string;
  theme?: string;
  characterName?: string;
  additionalCharacters?: string;
  setting?: string;
  pageCount?: number;
  lesson?: string;
  readingLevel?: string;
  maxWords?: number;
  maxSentences?: number;
  repeatPhrases?: boolean;
  allowDialogue?: boolean;
  requiredWords?: string[];
  sightWords?: string[];
  wordFamilies?: string[];
  avoidWords?: string[];
  characterDescription?: string;
};

const illustrationHeaders = { "content-type": "application/json", "cache-control": "no-store" };

function illustrationError(message: string, status: number) {
  return new Response(JSON.stringify({ error: message }), { status, headers: illustrationHeaders });
}

function dataUrlToBlob(source: string) {
  const match = source.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
  if (!match) throw new Error("Invalid reference image");
  const bytes = Uint8Array.from(atob(match[2]), character => character.charCodeAt(0));
  return new Blob([bytes], { type: match[1] });
}

function openAIAuthError(status: number, code?: string) {
  if (status === 401) return illustrationError("OpenAI rejected this API key. Replace OPENAI_API_KEY with a current key from platform.openai.com.", 401);
  if (status === 403) return illustrationError("The key is valid, but its OpenAI project does not have permission to use GPT Image. Check API billing, key permissions, and organization verification.", 403);
  if (status === 404 || code === "model_not_found") return illustrationError("GPT Image 2 is not available to this OpenAI project yet.", 404);
  return null;
}

function findResponseText(result: { output_text?: string; output?: Array<{ content?: Array<{ type?: string; text?: string }> }> }) {
  if (result.output_text) return result.output_text;
  for (const item of result.output || []) for (const content of item.content || []) if (content.type === "output_text" && content.text) return content.text;
  return "";
}

function capPageText(text: string, maxWords: number, maxSentences: number) {
  const sentences = text.trim().match(/[^.!?]+[.!?]?/g)?.slice(0, maxSentences).join(" ").trim() || text.trim();
  const shortened = sentences.split(/\s+/).slice(0, maxWords).join(" ").replace(/[,;:]$/, "");
  return /[.!?]$/.test(shortened) ? shortened : `${shortened}.`;
}

async function handleStory(request: Request, env: Env) {
  if (!env.OPENAI_API_KEY) return illustrationError("The AI story writer is not configured yet.", 503);
  let body: StoryRequest;
  try { body = await request.json(); } catch { return illustrationError("The story request could not be read.", 400); }
  const storyPrompt = body.storyPrompt?.trim();
  const characterName = body.characterName?.trim();
  const pageCount = Math.min(8, Math.max(4, Number(body.pageCount) || 4));
  const maxWords = Math.min(30, Math.max(3, Number(body.maxWords) || 8));
  const maxSentences = Math.min(3, Math.max(1, Number(body.maxSentences) || 1));
  if (!storyPrompt || storyPrompt.length < 10 || storyPrompt.length > 2500 || !characterName) return illustrationError("Add a little more detail to the story idea and main character.", 400);
  const storyInput = {
    storyPrompt,
    requestedTitle: body.title?.trim() || null,
    theme: body.theme?.slice(0, 120),
    characterName,
    otherCharacters: body.additionalCharacters?.slice(0, 300),
    setting: body.setting?.slice(0, 300),
    gentleLesson: body.lesson?.slice(0, 300),
    readingLevel: body.readingLevel,
    pageCount,
    maxWordsPerPage: maxWords,
    maxSentencesPerPage: maxSentences,
    useRepeatedPhrases: Boolean(body.repeatPhrases),
    allowSimpleDialogue: Boolean(body.allowDialogue),
    requiredWords: (body.requiredWords || []).slice(0, 40),
    sightWords: (body.sightWords || []).slice(0, 40),
    wordFamilies: (body.wordFamilies || []).slice(0, 20),
    avoidWords: (body.avoidWords || []).slice(0, 40),
    characterAppearance: body.characterDescription?.slice(0, 1200),
  };
  const pageSchema = {
    type: "object",
    additionalProperties: false,
    required: ["text", "illustrationPrompt"],
    properties: {
      text: { type: "string" },
      illustrationPrompt: { type: "string" },
    },
  };
  let openAIResponse: Response;
  try {
    openAIResponse = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { authorization: `Bearer ${env.OPENAI_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({
        model: "gpt-5.6-luna",
        reasoning: { effort: "low" },
        max_output_tokens: 4000,
        instructions: "Write a warm, coherent first-reading book for a young child. Follow every reading constraint. Use the requested words naturally across the whole book and never use avoided words. Give the story a clear beginning, small middle problem or discovery, and satisfying gentle ending. Each illustration prompt must describe the complete visible scene, recurring character appearance, action, setting, mood, and composition. Ask for polished children's picture-book art with no written text, letters, logos, trademarks, or frightening imagery. Return only the required structured result.",
        input: `Create the book from these requirements:\n${JSON.stringify(storyInput)}`,
        text: { format: { type: "json_schema", name: "first_reading_book", strict: true, schema: {
          type: "object",
          additionalProperties: false,
          required: ["title", "pages"],
          properties: {
            title: { type: "string" },
            pages: { type: "array", minItems: pageCount, maxItems: pageCount, items: pageSchema },
          },
        } } },
      }),
    });
  } catch {
    return illustrationError("The AI story service could not be reached. Please try again.", 502);
  }
  const result = await openAIResponse.json().catch(() => ({})) as { output_text?: string; output?: Array<{ content?: Array<{ type?: string; text?: string }> }>; error?: { code?: string } };
  if (!openAIResponse.ok) {
    console.warn("OpenAI story request failed", { status: openAIResponse.status, code: result.error?.code, requestId: openAIResponse.headers.get("x-request-id") });
    if (openAIResponse.status === 401) return illustrationError("OpenAI rejected the API key used by the story writer.", 401);
    if (openAIResponse.status === 403) return illustrationError("This OpenAI project does not have permission to use GPT-5.6 Luna.", 403);
    if (openAIResponse.status === 429) return illustrationError("The AI story limit was reached. Please wait a moment and try again.", 429);
    return illustrationError("The AI story writer could not create this book. Please try again.", 502);
  }
  try {
    const story = JSON.parse(findResponseText(result)) as { title: string; pages: Array<{ text: string; illustrationPrompt: string }> };
    if (!story.title?.trim() || story.pages?.length !== pageCount) throw new Error("Invalid story");
    story.pages = story.pages.map(page => ({ ...page, text: capPageText(page.text, maxWords, maxSentences) }));
    return new Response(JSON.stringify({ story, model: "gpt-5.6-luna" }), { headers: illustrationHeaders });
  } catch {
    return illustrationError("The AI story needs another try before it can be opened.", 502);
  }
}

async function handleIllustrationStatus(env: Env) {
  if (!env.OPENAI_API_KEY) return illustrationError("The AI illustrator is not configured yet.", 503);
  let response: Response;
  try {
    response = await fetch("https://api.openai.com/v1/models/gpt-image-2", {
      headers: { authorization: `Bearer ${env.OPENAI_API_KEY}` },
    });
  } catch {
    return illustrationError("The AI image service could not be reached.", 502);
  }
  const result = await response.json().catch(() => ({})) as { error?: { code?: string } };
  if (!response.ok) return openAIAuthError(response.status, result.error?.code) || illustrationError("The OpenAI connection check failed.", 502);
  return new Response(JSON.stringify({ ok: true, model: "gpt-image-2" }), { headers: illustrationHeaders });
}

async function handleStoryStatus(env: Env) {
  if (!env.OPENAI_API_KEY) return illustrationError("The AI story writer is not configured yet.", 503);
  let response: Response;
  try {
    response = await fetch("https://api.openai.com/v1/models/gpt-5.6-luna", {
      headers: { authorization: `Bearer ${env.OPENAI_API_KEY}` },
    });
  } catch {
    return illustrationError("The AI story service could not be reached.", 502);
  }
  if (response.status === 401) return illustrationError("OpenAI rejected the API key used by the story writer.", 401);
  if (response.status === 403 || response.status === 404) return illustrationError("GPT-5.6 Luna is not available to this OpenAI project.", response.status);
  if (!response.ok) return illustrationError("The AI story connection check failed.", 502);
  return new Response(JSON.stringify({ ok: true, model: "gpt-5.6-luna" }), { headers: illustrationHeaders });
}

async function handleIllustration(request: Request, env: Env) {
  if (!env.OPENAI_API_KEY) return illustrationError("The AI illustrator is not configured yet.", 503);
  let body: IllustrationRequest;
  try { body = await request.json(); } catch { return illustrationError("The illustration request could not be read.", 400); }
  const prompt = body.prompt?.trim();
  if (!prompt || prompt.length > 5000) return illustrationError("Please enter a shorter picture description.", 400);
  const quality = body.quality === "medium" ? "medium" : "low";
  const references = (body.referenceImages || []).slice(0, 4);
  let openAIResponse: Response;
  try {
    if (references.length) {
      const form = new FormData();
      form.append("model", "gpt-image-2");
      form.append("prompt", prompt);
      form.append("quality", quality);
      form.append("size", "1200x800");
      form.append("output_format", "jpeg");
      form.append("output_compression", "82");
      references.forEach((source, index) => form.append("image[]", dataUrlToBlob(source), `reference-${index + 1}.jpg`));
      openAIResponse = await fetch("https://api.openai.com/v1/images/edits", {
        method: "POST",
        headers: { authorization: `Bearer ${env.OPENAI_API_KEY}` },
        body: form,
      });
    } else {
      openAIResponse = await fetch("https://api.openai.com/v1/images/generations", {
        method: "POST",
        headers: { authorization: `Bearer ${env.OPENAI_API_KEY}`, "content-type": "application/json" },
        body: JSON.stringify({ model: "gpt-image-2", prompt, quality, size: "1200x800", output_format: "jpeg", output_compression: 82, n: 1 }),
      });
    }
  } catch {
    return illustrationError("The AI image service could not be reached. Please try again.", 502);
  }
  const result = await openAIResponse.json().catch(() => ({})) as { data?: Array<{ b64_json?: string }>; error?: { code?: string } };
  if (!openAIResponse.ok) {
    console.warn("OpenAI illustration request failed", { status: openAIResponse.status, code: result.error?.code, requestId: openAIResponse.headers.get("x-request-id") });
    if (result.error?.code === "moderation_blocked") return illustrationError("Try changing the picture description or reference image, then create it again.", 400);
    const authError = openAIAuthError(openAIResponse.status, result.error?.code);
    if (authError) return authError;
    if (openAIResponse.status === 429) return illustrationError("The AI image limit was reached. Please wait a moment and try again.", 429);
    return illustrationError("The AI illustrator could not create this picture. Please try again.", 502);
  }
  const base64 = result.data?.[0]?.b64_json;
  if (!base64) return illustrationError("The AI illustrator returned no picture. Please try again.", 502);
  return new Response(JSON.stringify({ imageUrl: `data:image/jpeg;base64,${base64}`, model: "gpt-image-2", quality }), { headers: illustrationHeaders });
}

interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/api/stories") {
      if (request.method !== "POST") return illustrationError("Method not allowed.", 405);
      return handleStory(request, env);
    }
    if (url.pathname === "/api/stories/status") {
      if (request.method !== "GET") return illustrationError("Method not allowed.", 405);
      return handleStoryStatus(env);
    }
    if (url.pathname === "/api/illustrations/status") {
      if (request.method !== "GET") return illustrationError("Method not allowed.", 405);
      return handleIllustrationStatus(env);
    }
    if (url.pathname === "/api/illustrations") {
      if (request.method !== "POST") return illustrationError("Method not allowed.", 405);
      return handleIllustration(request, env);
    }
    if (url.pathname === "/_vinext/image") {
      const allowedWidths = [...DEFAULT_DEVICE_SIZES, ...DEFAULT_IMAGE_SIZES];
      return handleImageOptimization(request, {
        fetchAsset: (path) => env.ASSETS.fetch(new Request(new URL(path, request.url))),
        transformImage: async (body, { width, format, quality }) => {
          const result = await env.IMAGES.input(body).transform(width > 0 ? { width } : {}).output({ format, quality });
          return result.response();
        },
      }, allowedWidths);
    }
    return handler.fetch(request, env, ctx);
  },
};
