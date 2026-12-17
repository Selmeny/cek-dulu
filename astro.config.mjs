// @ts-check
import { defineConfig } from "astro/config";
import { apiPlugin } from "./server/plugin.mjs";

// Project site on GitHub Pages: https://selmeny.github.io/cek-dulu/
// The check routes also run from `npm start` on a host that can keep list keys.
export default defineConfig({
  site: "https://selmeny.github.io",
  base: "/cek-dulu",
  trailingSlash: "always",
  vite: {
    plugins: [apiPlugin()],
  },
});
