import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Relative base: the same build works at any GitHub Pages path (user.github.io/<repo>/)
// or a custom domain, with no rebuild.
export default defineConfig({ plugins: [react()], base: "./", build: { chunkSizeWarningLimit: 900 } });
