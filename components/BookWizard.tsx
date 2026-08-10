"use client";

import { FormEvent, useState } from "react";
import { ArrowLeft, Sparkles } from "lucide-react";
import { GenerationSettings } from "@/lib/types";
import { Button, Card, cn, Field } from "./ui";

const automaticSettings: Omit<GenerationSettings, "storyPrompt" | "pageCount"> = {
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
  requiredWords: [],
  sightWords: [],
  wordFamilies: [],
  avoidWords: [],
  familiarNames: [],
  characterDescription:
    "Infer a consistent, child-friendly visual appearance for every recurring character from the story prompt.",
  generateImages: true,
};

export function BookWizard({
  onGenerate,
  onCancel,
}: {
  onGenerate: (settings: GenerationSettings) => Promise<void>;
  onCancel: () => void;
}) {
  const [storyPrompt, setStoryPrompt] = useState("");
  const [pageCount, setPageCount] = useState(4);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const prompt = storyPrompt.trim();

    if (prompt.length < 10) {
      setError("Please describe your story in at least 10 characters.");
      return;
    }

    setError("");
    setSubmitting(true);
    try {
      await onGenerate({
        ...automaticSettings,
        storyPrompt: prompt,
        pageCount,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="mx-auto min-h-screen max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
      <button
        type="button"
        onClick={onCancel}
        className="mb-6 inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-bold text-slate-600 transition hover:bg-white hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" /> Back home
      </button>

      <div className="mb-8 text-center">
        <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-violet-600 text-white shadow-lg shadow-violet-200">
          <Sparkles className="h-7 w-7" />
        </div>
        <h1 className="font-display text-4xl font-black tracking-tight text-slate-950 sm:text-5xl">
          What should your book be about?
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-base leading-7 text-slate-600">
          Describe the story you want. The AI will choose the title, shape the characters, write every page,
          and create matching illustrations automatically.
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
            {error ? (
              <p id="story-prompt-error" className="mt-2 text-sm font-semibold text-rose-600">
                {error}
              </p>
            ) : null}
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

          <div className="rounded-2xl bg-violet-50 px-4 py-3 text-sm leading-6 text-violet-950">
            After the book is created, you can rewrite the text or regenerate, prompt, and upload an
            illustration on any individual page.
          </div>

          <Button type="submit" className="w-full py-3 text-base" loading={submitting} disabled={!storyPrompt.trim()}>
            <Sparkles className="h-5 w-5" /> Write & illustrate my book
          </Button>
        </form>
      </Card>
    </main>
  );
}
