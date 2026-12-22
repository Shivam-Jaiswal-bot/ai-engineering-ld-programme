import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Bonus client for the MongoDB-backed tutor (Week 3 · 03).
export default defineConfig({
  plugins: [react()],
  server: { port: 5303, strictPort: true, proxy: { "/api": process.env.VITE_API_TARGET || "http://localhost:3303" } },
});
