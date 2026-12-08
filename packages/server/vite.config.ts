import { defineConfig } from "vite";

// The main scripts of the binaries, one build each: `vite build --ssr
// src/modeA.ts` gives modeA.cjs. A Node single executable only loads built-in
// modules, so each script bundles all libraries, with no shared chunk.
export default defineConfig({
  build: {
    outDir: "build",
    // Both builds write into it.
    emptyOutDir: false,
    rollupOptions: { output: { format: "cjs", entryFileNames: "[name].cjs" } },
  },
  ssr: { noExternal: true },
});
