import tailwindcss from "@tailwindcss/vite";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig(({ mode }) => {
  const port = Number(loadEnv(mode, "../..", "PORT").PORT || "8080");
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error("Invalid API port");
  return {
    plugins: [react(), tailwindcss()],
    server: {
      host: "127.0.0.1",
      strictPort: true,
      proxy: { "/api": "http://127.0.0.1:" + port },
    },
  };
});
