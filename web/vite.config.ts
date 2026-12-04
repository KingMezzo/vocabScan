import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  base: "/vocabScan/",
  plugins: [
    react(),
    VitePWA({
      registerType: "prompt",
      includeAssets: ["icon.svg", "apple-touch-icon.png"],
      manifest: {
        id: "/vocabScan/",
        name: "VocabScan",
        short_name: "VocabScan",
        lang: "de",
        description: "Deine Wörter. Dein Wissen. Offline lernen, ohne Konto.",
        start_url: "/vocabScan/",
        scope: "/vocabScan/",
        display: "standalone",
        theme_color: "#414fbd",
        background_color: "#f7f6f2",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          {
            src: "icon-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any maskable",
          },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,woff2}"],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        navigateFallback: "/vocabScan/index.html",
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  build: {
    target: "safari17",
    rollupOptions: {
      output: {
        manualChunks: (id) => {
          if (/node_modules\/(react|react-dom|scheduler)\//.test(id))
            return "react";
          if (/node_modules\/(@mui|@emotion)\//.test(id)) return "material";
          if (id.includes("node_modules/@zxing/")) return "qr";
          if (
            /node_modules\/(react-markdown|remark|rehype|micromark|mdast|hast|unist)/.test(
              id,
            )
          )
            return "markdown";
        },
      },
    },
  },
  test: { include: ["tests/**/*.test.ts"], setupFiles: ["tests/setup.ts"] },
});
