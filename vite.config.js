import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/@deck.gl") || id.includes("node_modules/deck.gl")) {
            return "vendor-deck";
          }

          if (id.includes("node_modules/@loaders.gl")) {
            return "vendor-loaders";
          }

          if (
            id.includes("node_modules/@luma.gl") ||
            id.includes("node_modules/@math.gl") ||
            id.includes("node_modules/@probe.gl")
          ) {
            return "vendor-vis";
          }

          if (id.includes("node_modules/react") || id.includes("node_modules/scheduler")) {
            return "vendor-react";
          }

          if (id.includes("node_modules/antd") || id.includes("node_modules/rc-")) {
            return "vendor-antd";
          }

          if (id.includes("node_modules")) {
            return "vendor-misc";
          }

          return undefined;
        },
      },
    },
  },
});
