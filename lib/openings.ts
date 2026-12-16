import { EnvHttpProxyAgent, fetch } from "undici";
import { z } from "zod";
import { listedMode } from "./discovery";
import { jobSchema, type Job } from "./jobs";

const endpoint = "https://raw.githubusercontent.com/SimplifyJobs/New-Grad-Positions/dev/.github/scripts/listings.json";
const dispatcher = new EnvHttpProxyAgent();
const day = 86400000;
const entrySchema = z.object({
  active: z.boolean(), is_visible: z.boolean(), date_posted: z.number(),
  company_name: z.string(), id: z.string(), title: z.string(), url: z.string(),
  locations: z.array(z.string()), category: z.string(),
});

export function recentOpenings(data: unknown, now = Date.now()): Job[] {
  if (!Array.isArray(data)) throw new Error("Unexpected feed format");
  const jobs: Job[] = [];
  let recognized = 0;
  for (const row of data) {
    const parsed = entrySchema.safeParse(row);
    if (!parsed.success) continue;
    recognized++;
    const entry = parsed.data;
    const posted = entry.date_posted * 1000;
    if (!entry.active || !entry.is_visible || posted < now - 30 * day || posted > now) continue;
    const location = entry.locations.join(" · ") || "Location unlisted";
    const countries = entry.locations.map((place) => /^Remote in (USA|Canada|UK|Nigeria|Germany|Ghana|Kenya|South Africa)$/i.exec(place)?.[1]);
    const restricted = countries.length > 0 && countries.every(Boolean);
    const result = jobSchema.safeParse({
      id: "simplify-" + entry.id, provider: "simplify", title: entry.title,
      company: entry.company_name, location, mode: listedMode(location),
      posted: new Date(posted).toISOString().slice(0,10),
      expires: new Date(posted + 30 * day).toISOString().slice(0,10),
      salary: "", industry: entry.category, experience: "Entry level", type: "Unspecified",
      description: "", skills: [], url: entry.url,
      countries: restricted ? countries : [],
      eligibility: restricted ? "Restricted" : /^remote (worldwide|anywhere)$/i.test(location) ? "Worldwide" : "Unclear",
    });
    if (result.success) jobs.push(result.data);
  }
  if (data.length && !recognized) throw new Error("Unrecognized job records");
  return jobs.sort((a,b) => b.posted.localeCompare(a.posted));
}

let pending: Promise<Job[]> | undefined;
let refreshAfter = 0;

export function publicOpenings() {
  if (!pending || Date.now() >= refreshAfter) {
    refreshAfter = Date.now() + 15 * 60 * 1000;
    pending = fetch(endpoint, { dispatcher, signal: AbortSignal.timeout(20000), redirect: "error" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Job list unavailable");
        return recentOpenings(await response.json());
      }).catch((error) => {
        pending = undefined;
        throw error;
      });
  }
  return pending;
}
