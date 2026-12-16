import { z } from "zod";
import { applicationDraft, selectEvidence } from "@/lib/assistant";
import { jobSchema, resumeSchema } from "@/lib/jobs";

const requestSchema = z.object({job: jobSchema, resume: resumeSchema, useAI: z.boolean().optional()});
export async function POST(request: Request) {
  if (Number(request.headers.get("content-length")) > 600000) return Response.json({error:"Request is too large."}, {status:413});
  const raw = await request.text();
  if (raw.length > 600000) return Response.json({error:"Request is too large."}, {status:413});
  const input = requestSchema.safeParse(await new Response(raw).json().catch(() => null));
  if (!input.success) return Response.json({error:"Select a valid job and resume."}, {status:400});
  const {job, resume, useAI} = input.data;
  let evidence: string[] = [];
  let notice = "";
  if (useAI) {
    try {
      evidence = await selectEvidence(job, resume);
      if (!evidence.length) notice = "LocalAI returned no usable evidence. Created a standard draft.";
    } catch {
      notice = "LocalAI was unavailable. Created a standard draft.";
    }
  }
  return Response.json({...applicationDraft(job,resume,evidence), notice});
}
