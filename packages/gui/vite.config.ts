import react from "@vitejs/plugin-react-swc";
import { defineConfig } from "vite";

export default defineConfig({
  // Relative paths: a release folder works wherever it is hosted.
  base: "./",
  plugins: [react()],
  build: {
    outDir: "build",
  },
});
