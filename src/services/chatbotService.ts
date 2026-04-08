import * as chrono from "chrono-node";
import { format } from "date-fns";
import { chatbotConfig } from "../config/chatbot";
import { ParsedTaskDraft, TaskPriority } from "../types";

const ASSISTANT_PROMPT = `
You convert natural-language task commands into JSON.
Return ONLY valid JSON with this exact shape:
{
  "title": "string",
  "date": "YYYY-MM-DD",
  "time": "HH:mm",
  "priority": "low|medium|high",
  "confidence": 0.0
}
Rules:
- Use 24-hour HH:mm.
- Keep title concise.
- Infer priority from urgency words; otherwise "medium".
- confidence must be between 0 and 1.
`;

interface ParseResponse {
  draft: ParsedTaskDraft;
  provider: "groq" | "openrouter" | "local-fallback";
  usedFallback: boolean;
  warning?: string;
}

function normalizePriority(priority: unknown): TaskPriority {
  const value = `${priority ?? ""}`.toLowerCase();
  if (value === "low" || value === "high") {
    return value;
  }
  return "medium";
}

function ensureDraft(raw: Partial<ParsedTaskDraft>, sourceModel: string): ParsedTaskDraft {
  const now = new Date();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(raw.date ?? "")
    ? (raw.date as string)
    : format(now, "yyyy-MM-dd");
  const time = /^([01]\d|2[0-3]):([0-5]\d)$/.test(raw.time ?? "")
    ? (raw.time as string)
    : format(now, "HH:mm");

  return {
    title: (raw.title ?? "Untitled task").trim() || "Untitled task",
    date,
    time,
    priority: normalizePriority(raw.priority),
    confidence:
      typeof raw.confidence === "number"
        ? Math.min(Math.max(raw.confidence, 0), 1)
        : 0.65,
    sourceModel,
  };
}

function parseJsonFromModel(content: string): Partial<ParsedTaskDraft> {
  try {
    return JSON.parse(content) as Partial<ParsedTaskDraft>;
  } catch {
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error("Model response did not include JSON.");
    }
    return JSON.parse(jsonMatch[0]) as Partial<ParsedTaskDraft>;
  }
}

function guessPriority(input: string): TaskPriority {
  const normalized = input.toLowerCase();
  if (/(urgent|asap|critical|immediately|today)/.test(normalized)) {
    return "high";
  }
  if (/(later|sometime|optional|low priority)/.test(normalized)) {
    return "low";
  }
  return "medium";
}

function cleanTitle(raw: string): string {
  return raw
    .replace(/^(add|create|schedule|remind me to|set)\s+(a\s+)?(task|todo)?\s*/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseTaskFromTextFallback(input: string, now = new Date()): ParsedTaskDraft {
  const parsed = chrono.parse(input, now, { forwardDate: true })[0];
  const parsedDate = parsed?.start?.date() ?? now;

  let titleSeed = input;
  if (parsed?.text) {
    titleSeed = titleSeed.replace(parsed.text, " ");
  }

  const title = cleanTitle(titleSeed) || "Untitled task";
  return ensureDraft(
    {
      title,
      date: format(parsedDate, "yyyy-MM-dd"),
      time: format(parsedDate, "HH:mm"),
      priority: guessPriority(input),
      confidence: parsed ? 0.74 : 0.55,
    },
    "local-fallback",
  );
}

async function callGroq(command: string): Promise<ParsedTaskDraft> {
  if (!chatbotConfig.groq.apiKey) {
    throw new Error("Groq API key is missing.");
  }

  const response = await fetch(chatbotConfig.groq.endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${chatbotConfig.groq.apiKey}`,
    },
    body: JSON.stringify({
      model: chatbotConfig.groq.model,
      temperature: 0.1,
      max_tokens: 180,
      messages: [
        { role: "system", content: ASSISTANT_PROMPT.trim() },
        { role: "user", content: command },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`Groq API failed (${response.status}).`);
  }

  const payload = await response.json();
  const content = payload?.choices?.[0]?.message?.content as string | undefined;
  if (!content) {
    throw new Error("Groq response had no content.");
  }

  return ensureDraft(parseJsonFromModel(content), "groq");
}

async function callOpenRouter(command: string): Promise<ParsedTaskDraft> {
  if (!chatbotConfig.openRouter.apiKey) {
    throw new Error("OpenRouter API key is missing.");
  }

  const response = await fetch(chatbotConfig.openRouter.endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${chatbotConfig.openRouter.apiKey}`,
      "HTTP-Referer": chatbotConfig.openRouter.referer,
      "X-Title": chatbotConfig.openRouter.title,
    },
    body: JSON.stringify({
      model: chatbotConfig.openRouter.model,
      temperature: 0.1,
      max_tokens: 180,
      messages: [
        { role: "system", content: ASSISTANT_PROMPT.trim() },
        { role: "user", content: command },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`OpenRouter API failed (${response.status}).`);
  }

  const payload = await response.json();
  const content = payload?.choices?.[0]?.message?.content as string | undefined;
  if (!content) {
    throw new Error("OpenRouter response had no content.");
  }

  return ensureDraft(parseJsonFromModel(content), "openrouter");
}

export async function parseTaskCommand(command: string): Promise<ParseResponse> {
  const trimmed = command.trim();
  if (!trimmed) {
    throw new Error("Please enter a task command first.");
  }

  try {
    const draft = await callGroq(trimmed);
    return { draft, provider: "groq", usedFallback: false };
  } catch (groqError) {
    try {
      const draft = await callOpenRouter(trimmed);
      return {
        draft,
        provider: "openrouter",
        usedFallback: false,
        warning: groqError instanceof Error ? groqError.message : undefined,
      };
    } catch (openRouterError) {
      const fallbackDraft = parseTaskFromTextFallback(trimmed);
      return {
        draft: fallbackDraft,
        provider: "local-fallback",
        usedFallback: true,
        warning:
          openRouterError instanceof Error
            ? openRouterError.message
            : "Cloud AI providers failed, local parser used.",
      };
    }
  }
}
