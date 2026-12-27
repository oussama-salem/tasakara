import * as chrono from "chrono-node";
import { format } from "date-fns";
import { chatbotConfig } from "../config/chatbot";
import { ParsedTaskDraft } from "../types";
import { taskSchema } from "../utils/validation";
import { combineDateAndTime } from "../utils/date";

export function parseTaskFromTextFallback(
  command: string,
  now = new Date(),
): ParsedTaskDraft {
  let text = command
    .trim()
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(
      /(?:غداً|غدًا|غدا|غد|\bghe?d[ad]\b|\bghdda\b|\bdemain\b)/gi,
      " tomorrow ",
    )
    .replace(/اليوم|lyoum|aujourd'hui/gi, " today ")
    .replace(/مع الثالثة/g, " at 3 pm ")
    .replace(
      /(?:m3a|مع)\s*(\d{1,2})(?![\d:])/gi,
      (_, v) => " at " + v + (Number(v) < 8 ? " pm " : " "),
    )
    .replace(
      /(?:à\s*)?(\d{1,2})h(\d\d)?\b/gi,
      (_, h, m) => " at " + h + ":" + (m || "00"),
    )
    .replace(
      /\b(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\b/gi,
      (w) =>
        [
          "Monday",
          "Tuesday",
          "Wednesday",
          "Thursday",
          "Friday",
          "Saturday",
          "Sunday",
        ][
          [
            "lundi",
            "mardi",
            "mercredi",
            "jeudi",
            "vendredi",
            "samedi",
            "dimanche",
          ].indexOf(w.toLowerCase())
        ],
    )
    .replace(/\s+/g, " ")
    .trim();
  const explicit = text.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0];
  const time = text.match(/\b(\d{1,2}):(\d\d)\b/);
  if (
    (explicit && combineDateAndTime(explicit, "12:00") === null) ||
    (time && (+time[1] > 23 || +time[2] > 59))
  )
    throw Error("Check the date and time in your request.");
  const repeat = /daily|every day|chaque jour|كل يوم/i.test(text)
    ? "daily"
    : /weekly|every week|chaque semaine|كل أسبوع/i.test(text)
      ? "weekly"
      : /monthly|every month|chaque mois|كل شهر/i.test(text)
        ? "monthly"
        : "none";
  text = text
    .replace(
      /daily|every day|chaque jour|كل يوم|weekly|every week|chaque semaine|كل أسبوع|monthly|every month|chaque mois|كل شهر/gi,
      " ",
    )
    .trim();
  const parsed = chrono.parse(text, now, { forwardDate: true })[0];
  const priority = /urgent|asap|critical|high priority|important|عاجل/i.test(
    text,
  )
    ? "high"
    : /later|optional|low priority/i.test(text)
      ? "low"
      : "medium";
  const date = parsed?.start.date() ?? new Date(now.getTime() + 3600000);
  const title = (parsed ? text.replace(parsed.text, " ") : text)
    .replace(
      /^(?:add|create|schedule|set|remind me|ajoute|fekerni|fkerni|ذكرني)\s*(?:(?:a|une)\s+)?(?:task|todo|tâche)?\s*/i,
      "",
    )
    .replace(/^(?:at|to|pour|باش)\s+/i, "")
    .replace(/(?:with )?(?:high|low) priority/gi, "")
    .replace(/\s+/g, " ")
    .replace(/[.،。]+$/, "")
    .trim();
  if (title.length < 2)
    throw Error("What should the task be called? Add a short title.");
  const values = taskSchema.parse({
    title,
    date: explicit ?? format(date, "yyyy-MM-dd"),
    time: format(date, "HH:mm"),
    priority,
    repeat,
  });
  return {
    ...values,
    confidence: parsed?.start.isCertain("hour") ? 0.84 : 0.6,
    sourceModel: "local-fallback",
    clarification: !parsed?.start.isCertain("hour")
      ? "Check the suggested time or choose another."
      : !parsed.start.isCertain("day") && !parsed.start.isCertain("weekday")
        ? "Check the suggested date."
        : undefined,
  };
}
export async function parseTaskCommand(command: string, token?: string) {
  const trimmed = command.trim();
  if (!trimmed) throw Error("Describe a task first.");
  if (
    token &&
    /^https:\/\//i.test(chatbotConfig.proxy) &&
    !/(period|cycle|menstru|ovulat|fertil|règles|دورة|حيض)/i.test(trimmed)
  ) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6500);
    try {
      const response = await fetch(chatbotConfig.proxy, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + token,
        },
        body: JSON.stringify({
          command: trimmed,
          today: format(new Date(), "yyyy-MM-dd"),
        }),
        signal: controller.signal,
      });
      if (!response.ok) throw Error();
      const { draft, provider } = await response.json();
      if (provider !== "groq" && provider !== "openrouter") throw Error();
      return {
        draft: {
          ...taskSchema.parse(draft),
          confidence: 0.8,
          sourceModel: provider,
        } as ParsedTaskDraft,
        provider,
        usedFallback: false,
      };
    } catch {
      /* Offline, rejected or malformed responses stay local. */
    } finally {
      clearTimeout(timer);
    }
  }
  return {
    draft: parseTaskFromTextFallback(trimmed),
    provider: "local-fallback",
    usedFallback: true,
  };
}
export function splitCommands(text: string) {
  return text
    .split(/[;\n؛]+/)
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 8);
}
