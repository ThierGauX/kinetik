import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import manifest from "./package.json";

const resolve = createRequire(import.meta.url).resolve;
const host = process.env.TAURI_DEV_HOST;

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: "font-licenses",
      generateBundle() {
        const source = Object.keys(manifest.dependencies)
          .filter((name) => name.startsWith("@fontsource/"))
          .map((name) => {
            const directory = dirname(resolve(name + "/latin-400.css"));
            return (
              name + "\n" + readFileSync(join(directory, "LICENSE"), "utf8")
            );
          })
          .join("\n");
        this.emitFile({ type: "asset", fileName: "font-licenses.txt", source });
      },
    },
  ],
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host
      ? {
          protocol: "ws",
          host,
          port: 1421,
        }
      : undefined,
    watch: {
      ignored: ["**/src-tauri/**"],
    },
  },
});
