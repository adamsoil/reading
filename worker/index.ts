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
    if (result.error?.code === "moderation_blocked") return illustrationError("Try changing the picture description or reference image, then create it again.", 400);
    if (openAIResponse.status === 401 || openAIResponse.status === 403) return illustrationError("The OpenAI key could not be authorized. Check the Site secret and API project access.", 502);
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
