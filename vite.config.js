import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      // netlify dev(8888) 側へ /api をプロキシ
      "/api": {
        target: "http://localhost:8888",
        changeOrigin: true
      }
    }
  }
});
