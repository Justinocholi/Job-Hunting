import { analyzeResume } from "./jobs";

export const maxResumeSize = 5 * 1024 * 1024;

export class ResumeError extends Error {
  constructor(message: string, readonly status = 422) {
    super(message);
  }
}

async function readPdf(data: Uint8Array) {
  const { PDFParse } = await import("pdf-parse");
  if (typeof window !== "undefined") PDFParse.setWorker("/pdf.worker.mjs");
  const parser = new PDFParse({ data });
  try {
    const info = await parser.getInfo();
    if (info.total > 35) throw new ResumeError("Choose a resume with 35 pages or fewer.");
    return (await parser.getText({ pageJoiner: "\n" })).text;
  } finally {
    await parser.destroy();
  }
}

async function readDocx(arrayBuffer: ArrayBuffer) {
  const mammoth = await import("mammoth");
  const input = typeof window === "undefined" ? { buffer: Buffer.from(arrayBuffer) } : { arrayBuffer };
  return (await mammoth.extractRawText(input)).value;
}

export async function readResume(form: FormData) {
  const file = form.get("resume");
  if (!(file instanceof File) || !file.size) throw new ResumeError("Choose a non-empty PDF or DOCX file.", 400);
  if (file.size > maxResumeSize) throw new ResumeError("Choose a file of 5 MB or less.", 413);
  const extension = file.name.split(".").pop()?.toLowerCase();
  const bytes = await file.arrayBuffer();
  const signature = new TextDecoder().decode(bytes.slice(0, 5));
  let text: string;
  try {
    if (extension === "pdf" && signature === "%PDF-") {
      text = await readPdf(new Uint8Array(bytes));
    } else if (extension === "docx" && signature.startsWith("PK")) {
      text = await readDocx(bytes);
    } else {
      throw new ResumeError("Choose a valid PDF or DOCX file.", 415);
    }
  } catch (error) {
    if (error instanceof ResumeError) throw error;
    if (error instanceof Error && error.name === "PasswordException") {
      throw new ResumeError("Export a copy of the PDF without password protection and try again.");
    }
    throw new ResumeError("Could not read this document. Try exporting a fresh PDF or DOCX.");
  }
  text = text.replaceAll("\u0000", "").trim().slice(0, 100000);
  if (text.length < 10) throw new ResumeError("No readable text found. Upload a text-based resume or an OCR export.");
  const name = String(form.get("name") ?? "").trim().slice(0, 150) || file.name || "Resume";
  return analyzeResume(name, text);
}
