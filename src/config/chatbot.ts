// Keys are loaded from environment variables.
// Local source recommendation: copy values from ./ai chatbot api.txt into .env (not committed).
export const chatbotConfig = {
  groq: {
    apiKey: process.env.EXPO_PUBLIC_GROQ_API_KEY ?? "",
    endpoint: "https://api.groq.com/openai/v1/chat/completions",
    model: "llama-3.3-70b-versatile",
  },
  openRouter: {
    apiKey: process.env.EXPO_PUBLIC_OPENROUTER_API_KEY ?? "",
    endpoint: "https://openrouter.ai/api/v1/chat/completions",
    model: process.env.EXPO_PUBLIC_OPENROUTER_MODEL ?? "google/gemma-3-27b-it:free",
    referer: process.env.EXPO_PUBLIC_OPENROUTER_REFERER ?? "https://taskara.app",
    title: process.env.EXPO_PUBLIC_OPENROUTER_TITLE ?? "Tasakara Assistant",
  },
};
