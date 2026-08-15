import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The React dev server (Vite) runs on its own port. The Node/WebSocket
// server runs separately on port 3001. We expose the backend's URL to the
// client via import.meta.env so the app knows where to open the socket.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
  },
});
