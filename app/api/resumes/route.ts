import { PDFParse } from "pdf-parse";
import mammoth from "mammoth";
import { analyzeResume } from "@/lib/jobs";

export const runtime = "nodejs";
const maxSize = 5 * 1024 * 1024;

export async function POST(request: Request) {
  if (Number(request.headers.get("content-length")) > maxSize + 65536) return Response.json({error:"Choose a file under 5 MB."}, {status:413});
  const body = await request.formData().catch(() => null);
  const file = body?.get("resume");
  if (!(file instanceof File)) return Response.json({error:"Choose a PDF or DOCX file."}, {status:400});
  if (!file.size || file.size > maxSize) return Response.json({error:"Choose a non-empty file under 5 MB."}, {status:413});
  const ext = file.name.split(".").pop()?.toLowerCase();
  const buffer = Buffer.from(await file.arrayBuffer());
  let text: string;
  try {
    if (ext === "pdf" && buffer.subarray(0,5).toString() === "%PDF-") {
      const pdf = new PDFParse({data:buffer});
      try {
        const info = await pdf.getInfo();
        if (info.total > 35) return Response.json({error:"Choose a resume with 35 pages or fewer."}, {status:422});
        text = (await pdf.getText({pageJoiner:"\n"})).text;
      } finally { await pdf.destroy(); }
    } else if (ext === "docx" && buffer.subarray(0,2).toString() === "PK") {
      text = (await mammoth.extractRawText({buffer})).value;
    } else {
      return Response.json({error:"Choose a valid PDF or DOCX file."}, {status:415});
    }
  } catch {
    return Response.json({error:"This document could not be read. Try exporting a new PDF or DOCX."}, {status:422});
  }
  text = text.trim().replaceAll("\u0000", "").slice(0,100000);
  if (text.length < 10) return Response.json({error:"No readable text found. Upload a text-based resume or an OCR export."}, {status:422});
  const name = String(body?.get("name") ?? "").trim().slice(0,150) || file.name;
  return Response.json(analyzeResume(name,text));
}
