import { copyFile, mkdir } from "node:fs/promises";

// Serve the worker shipped with the installed parser, including on offline networks.
const worker = new URL("../web/pdf.worker.mjs", import.meta.resolve("pdf-parse"));
const target = new URL("../public/pdf.worker.mjs", import.meta.url);
await mkdir(new URL(".", target), { recursive: true });
await copyFile(worker, target);
