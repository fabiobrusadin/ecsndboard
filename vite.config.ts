import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";
import { suoni } from "./suoni.plugin.ts";

export default defineConfig({
  base: "./", // funziona anche in una sottocartella (GitHub Pages)
  plugins: [
    suoni(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icons/180.png"],
      workbox: {
        globPatterns: ["**/*.{js,css,html,png,woff2,mp3,m4a,wav,webmanifest}"],
        maximumFileSizeToCacheInBytes: 10 * 1024 * 1024,
      },
      manifest: {
        name: "EC Soundboard",
        short_name: "EC Soundboard",
        lang: "it",
        display: "standalone",
        background_color: "#15131c",
        theme_color: "#15131c",
        icons: [192, 512].map((n) => ({ src: `icons/${n}.png`, sizes: `${n}x${n}`, type: "image/png" })),
      },
    }),
  ],
});
