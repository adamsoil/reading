"use client";

import { ChangeEvent, FormEvent, useState } from "react";
import { ArrowLeft, ArrowRight, FileText, Paperclip, Sparkles, Trash2, Upload } from "lucide-react";
import { GenerationSettings, StoryAttachment } from "@/lib/types";
import { wordFamilies } from "@/lib/data";
import { Button, Card, cn, Field, Pill } from "./ui";
import { WordTagInput } from "./WordTagInput";

const automaticSettings: Omit<GenerationSettings, "storyPrompt" | "pageCount" | "requiredWords" | "wordFamilies" | "avoidWords"> = {
  title: "",
  theme: "AI-generated story",
  characterName: "the main character",
  additionalCharacters: "",
  setting: "the setting described in the prompt",
  lesson: "",
  readingLevel: "first-reader",
  maxWords: 12,
  maxSentences: 2,
  repeatPhrases: true,
  allowDialogue: true,
  sightWords: [],
  familiarNames: [],
  characterDescription:
    "Infer a consistent, child-friendly visual appearance for every recurring character from the story prompt.",
  generateImages: true,
};

const readAsDataUrl = (file: File) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result));
  reader.onerror = reject;
  reader.readAsDataURL(file);
});

const readAsText = (file: File) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result));
  reader.onerror = reject;
  reader.readAsText(file);
});

async function prepareImage(file: File) {
  const source = await readAsDataUrl(file);
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const element = new Image();
    element.onload = () => resolve(element);
    element.onerror = reject;
    element.src = source;
  });
  const scale = Math.min(1, 1200 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.82);
}

export function BookWizard({
  onGenerate,
  onCancel,
}: {
  onGenerate: (settings: GenerationSettings) => Promise<void>;
  onCancel: () => void;
}) {
  const [step, setStep] = useState<"story" | "words">("story");
  const [storyPrompt, setStoryPrompt] = useState("");
  const [pageCount, setPageCount] = useState(4);
  const [requiredWords, setRequiredWords] = useState<string[]>([]);
  const [selectedFamilies, setSelectedFamilies] = useState<string[]>([]);
  const [avoidWords, setAvoidWords] = useState<string[]>([]);
  const [attachments, setAttachments] = useState<StoryAttachment[]>([]);
  const [attachmentNotice, setAttachmentNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const addAttachments = async (event: ChangeEvent<HTMLInputElement>) => {
    const available = Math.max(0, 4 - attachments.length);
    const files = [...(event.target.files || [])].slice(0, available);
    event.target.value = "";
    if (!files.length) {
      if (!available) setAttachmentNotice("You can add up to 4 attachments.");
      return;
    }
    const supported = files.filter(file => file.type.startsWith("image/") || file.type === "application/pdf" || file.type === "text/plain");
    if (supported.length !== files.length) {
      setAttachmentNotice("Use a JPG, PNG, WebP, PDF, or plain text file.");
    }
    try {
      const next = await Promise.all(supported.map(async file => {
        if (file.type.startsWith("image/")) {
          if (file.size > 5_000_000) throw new Error("Each image must be smaller than 5 MB.");
          return { id: crypto.randomUUID(), name: file.name, mimeType: "image/jpeg", kind: "image" as const, dataUrl: await prepareImage(file) };
        }
        if (file.type === "application/pdf") {
          if (file.size > 3_000_000) throw new Error("Each PDF must be smaller than 3 MB.");
          return { id: crypto.randomUUID(), name: file.name, mimeType: file.type, kind: "pdf" as const, dataUrl: await readAsDataUrl(file) };
        }
        if (file.size > 200_000) throw new Error("Each text file must be smaller than 200 KB.");
        return { id: crypto.randomUUID(), name: file.name, mimeType: file.type || "text/plain", kind: "text" as const, text: (await readAsText(file)).slice(0, 30_000) };
      }));
      setAttachments(current => [...current, ...next].slice(0, 4));
      setAttachmentNotice(`${next.length} ${next.length === 1 ? "attachment" : "attachments"} ready to guide the story.`);
    } catch (attachmentError) {
      setAttachmentNotice(attachmentError instanceof Error ? attachmentError.message : "That attachment could not be read.");
    }
  };

  const continueToWords = () => {
    if (storyPrompt.trim().length < 10) {
      setError("Please describe your story in at least 10 characters.");
      return;
    }
    setError("");
    setStep("words");
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (step === "story") return continueToWords();
    setSubmitting(true);
    try {
      await onGenerate({
        ...automaticSettings,
        storyPrompt: storyPrompt.trim(),
        pageCount,
        requiredWords,
        wordFamilies: selectedFamilies,
        avoidWords,
        storyAttachments: attachments,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="mx-auto min-h-screen max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
      <button
        type="button"
        onClick={() => step === "words" ? setStep("story") : onCancel()}
        className="mb-6 inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-bold text-slate-600 transition hover:bg-white hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" /> {step === "words" ? "Back to story" : "Back home"}
      </button>

      <div className="mb-7 flex justify-center gap-2" aria-label="Book creation progress">
        <span className={cn("h-2 w-20 rounded-full", step === "story" ? "bg-violet-600" : "bg-violet-200")} />
        <span className={cn("h-2 w-20 rounded-full", step === "words" ? "bg-violet-600" : "bg-slate-200")} />
      </div>

      {step === "story" ? (
        <>
          <div className="mb-8 text-center">
            <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-violet-600 text-white shadow-lg shadow-violet-200">
              <Sparkles className="h-7 w-7" />
            </div>
            <h1 className="font-display text-4xl font-black tracking-tight text-slate-950 sm:text-5xl">
              What should your book be about?
            </h1>
            <p className="mx-auto mt-3 max-w-2xl text-base leading-7 text-slate-600">
              Describe the story you want. Next, you’ll choose the CVC words your child is practising.
            </p>
          </div>

          <Card className="p-5 sm:p-8">
            <form onSubmit={submit} className="space-y-7">
              <Field label="Your story prompt" hint="Include any characters, setting, mood, lesson, or visual style you care about.">
                <textarea
                  value={storyPrompt}
                  onChange={(event) => {
                    setStoryPrompt(event.target.value);
                    if (error) setError("");
                  }}
                  rows={9}
                  autoFocus
                  placeholder="For example: Create a warm, funny story about a shy little fox named Fern who wants to join the woodland music show. Use soft watercolor illustrations, repeat a simple encouraging phrase, and end with Fern feeling brave."
                  className="w-full resize-y rounded-2xl border border-slate-200 bg-white px-4 py-4 text-base leading-7 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? "story-prompt-error" : undefined}
                />
                {error ? <p id="story-prompt-error" className="mt-2 text-sm font-semibold text-rose-600">{error}</p> : null}
              </Field>

              <Field label="Add a picture or attachment (optional)" hint="Use a photo, drawing, PDF, or text note to guide the characters, setting, objects, or events in the story.">
                <label className="flex min-h-28 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-violet-200 bg-violet-50/60 px-5 py-5 text-center transition hover:border-violet-400 hover:bg-violet-50">
                  <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white text-violet-600 shadow-sm"><Upload className="h-5 w-5" /></span>
                  <span className="mt-2 text-sm font-black text-slate-900">Choose pictures or files</span>
                  <span className="mt-1 text-xs text-slate-500">Up to 4 JPG, PNG, WebP, PDF, or TXT files</span>
                  <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf,text/plain,.txt" multiple onChange={addAttachments} className="sr-only" />
                </label>
                {attachments.length ? <div className="mt-3 grid gap-2 sm:grid-cols-2">{attachments.map(attachment => (
                  <div key={attachment.id} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3">
                    {attachment.kind === "image" && attachment.dataUrl ? <img src={attachment.dataUrl} alt="" className="h-12 w-12 rounded-xl object-cover" /> : <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-600">{attachment.kind === "pdf" ? <FileText className="h-5 w-5" /> : <Paperclip className="h-5 w-5" />}</span>}
                    <span className="min-w-0 flex-1"><b className="block truncate text-sm text-slate-900">{attachment.name}</b><span className="text-xs capitalize text-slate-500">{attachment.kind} reference</span></span>
                    <button type="button" onClick={() => setAttachments(current => current.filter(item => item.id !== attachment.id))} className="rounded-xl p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600" aria-label={`Remove ${attachment.name}`}><Trash2 className="h-4 w-4" /></button>
                  </div>
                ))}</div> : null}
                {attachmentNotice ? <p role="status" className="mt-2 text-xs font-semibold text-violet-700">{attachmentNotice}</p> : null}
              </Field>

              <Field label="Number of pages" hint="Each page will receive its own story text and illustration.">
                <div className="grid grid-cols-5 gap-2 sm:max-w-lg">
                  {[4, 5, 6, 7, 8].map((count) => (
                    <button
                      key={count}
                      type="button"
                      onClick={() => setPageCount(count)}
                      className={cn(
                        "rounded-2xl border px-3 py-3 text-base font-black transition",
                        pageCount === count
                          ? "border-violet-600 bg-violet-600 text-white shadow-md shadow-violet-200"
                          : "border-slate-200 bg-white text-slate-700 hover:border-violet-300 hover:bg-violet-50",
                      )}
                      aria-pressed={pageCount === count}
                    >
                      {count}
                    </button>
                  ))}
                </div>
              </Field>

              <Button type="submit" className="w-full py-3 text-base" disabled={!storyPrompt.trim()}>
                Choose reading words <ArrowRight className="h-5 w-5" />
              </Button>
            </form>
          </Card>
        </>
      ) : (
        <>
          <div className="mb-8 text-center">
            <Pill tone="coral">Step 2 of 2</Pill>
            <h1 className="mt-4 font-display text-4xl font-black tracking-tight text-slate-950 sm:text-5xl">
              Choose the words to practise.
            </h1>
            <p className="mx-auto mt-3 max-w-2xl text-base leading-7 text-slate-600">
              The story will follow your idea while naturally using the target words and CVC families you select.
            </p>
          </div>

          <Card className="p-5 sm:p-8">
            <form onSubmit={submit} className="space-y-8">
              <Field label="Target words" hint="Type a word and press Enter. You can change or remove each word.">
                <WordTagInput value={requiredWords} onChange={setRequiredWords} label="Target words" placeholder="cat, run, sun…" />
              </Field>

              <Field label="CVC word families" hint="Choose any families you want the story to draw words from.">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                  {Object.entries(wordFamilies).map(([family, words]) => {
                    const selected = selectedFamilies.includes(family);
                    return (
                      <button
                        type="button"
                        key={family}
                        onClick={() => setSelectedFamilies(selected ? selectedFamilies.filter(item => item !== family) : [...selectedFamilies, family])}
                        className={cn(
                          "rounded-2xl border-2 p-3 text-left transition",
                          selected ? "border-violet-500 bg-violet-50" : "border-slate-200 bg-white hover:border-violet-300",
                        )}
                        aria-pressed={selected}
                      >
                        <b className="text-slate-900">{family}</b>
                        <span className="mt-1 block truncate text-xs text-slate-500">{words.join(", ")}</span>
                      </button>
                    );
                  })}
                </div>
              </Field>

              <Field label="Words not to include" hint="The story writer will avoid these words.">
                <WordTagInput value={avoidWords} onChange={setAvoidWords} label="Words not to include" placeholder="Type a word to avoid…" />
              </Field>

              <div className="rounded-2xl bg-violet-50 px-4 py-3 text-sm leading-6 text-violet-950">
                You can change the CVC words again from any page after the book is created.
              </div>

              <Button type="submit" className="w-full py-3 text-base" loading={submitting}>
                <Sparkles className="h-5 w-5" /> Write & illustrate my book
              </Button>
            </form>
          </Card>
        </>
      )}
    </main>
  );
}
