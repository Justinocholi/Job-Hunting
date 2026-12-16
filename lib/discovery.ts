import { extractSkills, jobSchema, type Job } from "./jobs";
import { z } from "zod";

const descriptionOf = (value: string) => value.replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&amp;/g,"&").replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim().slice(0,30000);
const dateOf = (value?: string | number) => {
  const date = new Date(value ?? Date.now());
  return Number.isNaN(date.getTime()) ? new Date().toISOString().slice(0,10) : date.toISOString().slice(0,10);
};

const greenhouse = z.object({ jobs:z.array(z.object({
  id:z.number(), title:z.string(), location:z.object({name:z.string()}).optional(), absolute_url:z.string(),
  first_published:z.string().nullable().optional(), updated_at:z.string().optional(), content:z.string().optional(),
})) });
const lever = z.array(z.object({
  id:z.string(), text:z.string(), hostedUrl:z.string(), createdAt:z.number().optional(), workplaceType:z.string().optional(),
  categories:z.object({location:z.string().optional(), commitment:z.string().optional(), team:z.string().optional()}).optional(),
  descriptionPlain:z.string().optional(), description:z.string().optional(),
  salaryRange:z.object({min:z.number(),max:z.number(),currency:z.string(),interval:z.string().optional()}).optional(),
}));

export function listedMode(value: string) {
  if (/hybrid/i.test(value)) return "Hybrid";
  if (/remote/i.test(value)) return "Remote";
  if (/on[ -]?site|in[ -]person/i.test(value)) return "Onsite";
  return "Unspecified";
}

export function listedEligibility(value: string) {
  if (/\b(?:must (?:be based|reside|live)|no (?:visa )?sponsorship|work authorization required)\b/i.test(value)) return "Restricted";
  if (/\b(?:applicants|candidates)\b.{0,40}\b(?:worldwide|any country)\b/i.test(value) || /\bremote\s*[-–·:]?\s*worldwide\b/i.test(value)) return "Worldwide";
  return "Unclear";
}

type Source = { provider:"greenhouse"|"lever"; board:string; company:string };
export function discoverySources(): Source[] {
  return (process.env.AUTHORIZED_JOB_BOARDS ?? "").split(",").flatMap((entry): Source[] => {
    const [provider, board, company] = entry.trim().split(":");
    if ((provider !== "greenhouse" && provider !== "lever") || !/^[a-zA-Z0-9_-]+$/.test(board ?? "")) return [];
    return [{provider, board, company: company?.trim() || board}];
  }).slice(0,10);
}

export async function fetchBoard(source: Source): Promise<Job[]> {
  const {provider,board,company} = source;
  const url = provider === "greenhouse"
    ? `https://boards-api.greenhouse.io/v1/boards/${board}/jobs?content=true`
    : `https://api.lever.co/v0/postings/${board}?mode=json`;
  const response = await fetch(url, {signal:AbortSignal.timeout(10000), redirect:"error", next:{revalidate:900}});
  if (!response.ok) throw new Error(`Board returned HTTP ${response.status}`);
  const payload: unknown = await response.json();
  const rows = provider === "greenhouse"
    ? greenhouse.parse(payload).jobs.map((entry) => ({
      id:String(entry.id), title:entry.title, location:entry.location?.name, url:entry.absolute_url, posted:dateOf(entry.first_published ?? entry.updated_at),
      mode:listedMode(entry.location?.name ?? ""), description:descriptionOf(entry.content ?? ""), industry:"", type:"", salary:"", salaryMin:undefined, salaryMax:undefined, currency:undefined,
    }))
    : lever.parse(payload).map((entry) => {
      const salary=entry.salaryRange;
      return {
        id:entry.id, title:entry.text, location:entry.categories?.location, url:entry.hostedUrl, posted:dateOf(entry.createdAt),
        mode:listedMode(entry.workplaceType ?? entry.categories?.location ?? ""), description:descriptionOf(entry.descriptionPlain ?? entry.description ?? ""),
        industry:"", type:entry.categories?.commitment ?? "", salary:salary ? `${salary.currency} ${salary.min.toLocaleString("en-US")} – ${salary.max.toLocaleString("en-US")} ${salary.interval ?? ""}`.trim() : "",
        salaryMin:salary?.interval === "per-year-salary" ? salary.min : undefined, salaryMax:salary?.interval === "per-year-salary" ? salary.max : undefined, currency:salary?.currency,
      };
    });
  return rows.slice(0,2000).flatMap((row) => {
    const result = jobSchema.safeParse({...row, id:`${provider}-${board}-${row.id}`, company, location:row.location || "Location unlisted",
      industry:row.industry || "Unspecified", type:row.type || "Unspecified", experience:"Unspecified", countries:[],
      eligibility:listedEligibility(`${row.location ?? ""} ${row.description}`), skills:extractSkills(row.description),
    });
    return result.success ? [result.data] : [];
  });
}
