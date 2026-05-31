import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

export default defineConfig(({ mode }) => ({
  // Use relative paths so Electron can load files from dist/ via file:// protocol
  base: mode === "production" ? "./" : "/",
  server: {
    host: true,
    port: 8080,
  },
  plugins: [
    react(),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    // Output to dist/ folder (default)
    outDir: "dist",
    // Generate sourcemaps only in development
    sourcemap: mode !== "production",
  },
}));



// import { defineConfig } from "vite";
// import react from "@vitejs/plugin-react-swc";
// import path from "path";

// // https://vitejs.dev/config/
// export default defineConfig({
//   server: {
//     host: true, // allows access from external domains
//     port: 8080,
//     allowedHosts: [
//       "tgcdma.in",
//       "www.tgcdma.in"
//     ],
//   },
//   plugins: [react()],
//   resolve: {
//     alias: {
//       "@": path.resolve(__dirname, "./src"),
//     },
//   },
// });
