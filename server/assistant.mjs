// Optional Node handler. Install firebase-admin in the server environment only.
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
initializeApp();
const providers = [
  [
    "groq",
    "https://api.groq.com/openai/v1/chat/completions",
    process.env.GROQ_API_KEY,
    process.env.GROQ_MODEL,
  ],
  [
    "openrouter",
    "https://openrouter.ai/api/v1/chat/completions",
    process.env.OPENROUTER_API_KEY,
    process.env.OPENROUTER_MODEL,
  ],
];
export async function assistant(req, res) {
  if (req.method !== "POST") return res.sendStatus(405);
  try {
    await getAuth().verifyIdToken(
      (req.headers.authorization ?? "").replace(/^Bearer /, ""),
      true,
    );
  } catch {
    return res.sendStatus(401);
  }
  const { command, today } = req.body ?? {};
  if (
    typeof command !== "string" ||
    command.length > 1000 ||
    !/^\d{4}-\d\d-\d\d$/.test(today) ||
    /period|cycle|menstru|ovulat|fertil|règles|دورة|حيض/i.test(command)
  )
    return res.sendStatus(400);
  for (const [provider, url, key, model] of providers) {
    if (!key || !model) continue;
    try {
      const reply = await fetch(url, {
        method: "POST",
        signal: AbortSignal.timeout(2700),
        headers: {
          Authorization: "Bearer " + key,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          max_tokens: 200,
          messages: [
            {
              role: "system",
              content:
                "Today is " +
                today +
                ". Return one JSON object with title, date (YYYY-MM-DD), time (HH:mm), priority (low, medium or high) and repeat (none, daily, weekly, monthly). Only produce a draft.",
            },
            { role: "user", content: command },
          ],
        }),
      });
      if (!reply.ok) continue;
      const raw = (await reply.json()).choices[0].message.content;
      const draft = JSON.parse(raw.match(/\{[\s\S]*\}/)[0]);
      if (draft.title && draft.date && draft.time)
        return res.json({ provider, draft });
    } catch {
      continue;
    }
  }
  res.sendStatus(503);
}
