import { maxResumeSize, readResume, ResumeError } from "@/lib/read-resume";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (Number(request.headers.get("content-length")) > maxResumeSize + 65536) {
    return Response.json({ error: "Choose a file of 5 MB or less." }, { status: 413 });
  }
  const form = await request.formData().catch(() => null);
  if (!form) return Response.json({ error: "Submit a PDF or DOCX as form data." }, { status: 400 });
  try {
    return Response.json(await readResume(form));
  } catch (error) {
    if (error instanceof ResumeError) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    return Response.json({ error: "Resume processing failed. Please try again." }, { status: 500 });
  }
}
