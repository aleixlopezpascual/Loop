import path from "path";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ".", "");
  const geminiApiKey = env.GEMINI_API_KEY || env.VITE_GEMINI_API_KEY;
  const liveModelId = env.GEMINI_LIVE_MODEL_ID || env.VITE_GEMINI_LIVE_MODEL_ID;
  const textModel = env.GEMINI_TEXT_MODEL || env.VITE_GEMINI_TEXT_MODEL || "gemini-3-flash-preview";
  return {
    server: {
      port: 3000,
      host: "0.0.0.0",
    },
    plugins: [react()],
    define: {
      "process.env.API_KEY": JSON.stringify(geminiApiKey),
      "process.env.GEMINI_API_KEY": JSON.stringify(geminiApiKey),
      "process.env.GEMINI_LIVE_MODEL_ID": JSON.stringify(liveModelId),
      "process.env.GEMINI_TEXT_MODEL": JSON.stringify(textModel),
    },
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "."),
      },
    },
    test: {
      environment: "jsdom",
      globals: true,
      setupFiles: ["./tests/setup.ts"],
    },
  };
});
