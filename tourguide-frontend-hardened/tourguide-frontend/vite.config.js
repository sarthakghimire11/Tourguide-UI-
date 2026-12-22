import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://localhost:5000",
        changeOrigin: true,
      },
      // The chat socket connects to io("/", ...) — i.e. this dev server's own
      // origin — using Socket.IO's default "/socket.io" path. Without this
      // rule, that handshake has nowhere to go (the backend socket server
      // lives on :5000) and silently never connects, so messages never send.
      // ws: true is required so the WebSocket upgrade is proxied too, not
      // just the initial HTTP polling handshake.
      "/socket.io": {
        target: "http://localhost:5000",
        changeOrigin: true,
        ws: true,
      },
    },
  },
  build: {
    rollupOptions: {
      output: {
        // Stable vendor chunks: better long-term caching, no >500 kB chunk.
        manualChunks: {
          react:   ["react", "react-dom", "react-router-dom"],
          query:   ["@tanstack/react-query", "axios"],
          icons:   ["lucide-react"],
          realtime:["socket.io-client"],
          forms:   ["react-hook-form", "react-hot-toast"],
        },
      },
    },
  },
  optimizeDeps: {
    esbuildOptions: {
      loader: { ".js": "jsx" },
    },
  },
});
