import { defineConfig } from "vite";

// mode-a.cjs: the main script of the Mode A binary. A Node single executable
// only loads built-in modules, so all libraries are bundled in.
export default defineConfig({
  build: {
    outDir: "build",
    ssr: "src/modeA.ts",
    rollupOptions: { output: { format: "cjs", entryFileNames: "mode-a.cjs" } },
  },
  ssr: { noExternal: true },
});
