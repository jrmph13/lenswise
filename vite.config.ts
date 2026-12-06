import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// https://vitejs.dev/config/
export default defineConfig({
  // Relative base: works on Vercel, Netlify, GitHub Pages sub-paths and as an installed PWA
  base: "./",
  plugins: [react()],
});
