import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Defaults to the Map-backed tutor (Week 3 · 01). Point VITE_API_TARGET at the
// MongoDB-backed tutor (Week 3 · 03, port 3303) to reuse this UI there.
export default defineConfig({
  plugins: [react()],
  server: { port: 5302, strictPort: true, proxy: { "/api": process.env.VITE_API_TARGET || "http://localhost:3301" } },
});
