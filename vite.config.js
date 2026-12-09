import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Emulator modunda Auth emulatoru uygulamayla ayni adresten (localhost:5173) gecirilir.
// Boylece Google girisi yayindaki gibi "ayni alan adi" uzerinden calisir ve yonlendirmeli giris de test edilebilir.
const AUTH_EMU = "http://127.0.0.1:9099";
const authProxy = Object.fromEntries(
  ["/emulator", "/identitytoolkit.googleapis.com", "/securetoken.googleapis.com"].map((p) => [p, { target: AUTH_EMU, changeOrigin: true }]),
);

// Firebase SDK tek parcada ~250 KB (gzip); uyari esigi buna gore.
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  build: { chunkSizeWarningLimit: 1000 },
  server: mode === "emulator" ? { proxy: authProxy } : {},
}));
