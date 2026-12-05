import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Allow the forwarded hostnames used by GitHub Codespaces and VS Code tunnels.
    allowedHosts: [".app.github.dev", ".devtunnels.ms"],
    proxy: {
      "/api": "http://127.0.0.1:8000",
    },
  },
});
