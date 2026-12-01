import { defineConfig } from "vite";

export default defineConfig({
  // Relative paths: a release folder works wherever it is hosted.
  base: "./",
  build: {
    outDir: "build",
  },
});
