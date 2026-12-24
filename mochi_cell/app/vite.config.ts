import { defineConfig } from "vite";
export default defineConfig({ base: "./", define: { __VERSION__: JSON.stringify(process.env.CELL_VERSION ?? "시험판") }, build: { target: "es2022", chunkSizeWarningLimit: 9000, license: { fileName: "licenses.txt" } } });
