import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The dev server proxies /api to the Express API, so no CORS middleware is needed.
export default defineConfig({
  plugins: [react()],
  server: { port: 5201, strictPort: true, proxy: { "/api": process.env.VITE_API_TARGET || "http://localhost:8006" } },
});
