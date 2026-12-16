import { z } from "zod";

export const statuses = ["Saved", "Applied", "Interview", "Offer", "Rejected"] as const;
export type Status = typeof statuses[number];
export const modes = ["Remote", "Hybrid", "Onsite"] as const;
export const eligibilityTypes = ["Worldwide", "Restricted", "Unclear"] as const;
export const jobSchema = z.object({
  id: z.string().min(1), company: z.string().trim().min(1).max(150),
  title: z.string().trim().min(1).max(200), location: z.string().trim().min(1),
  mode: z.enum([...modes, "Unspecified"]), salary: z.string().trim(), salaryMin: z.number().nonnegative().optional(),
  salaryMax: z.number().nonnegative().optional(), currency: z.string().length(3).optional(),
  posted: z.iso.date(), experience: z.string(), industry: z.string(), type: z.string(),
  description: z.string().max(30000), url: z.url({ protocol: /^https?$/ }),
  eligibility: z.enum(eligibilityTypes), countries: z.array(z.string().trim().min(1).max(100)).max(250), skills: z.array(z.string().trim().min(1).max(150)).max(100),
  expires: z.iso.date().optional(), brand: z.string().optional(), provider: z.literal("simplify").optional(),
});
export type Job = z.infer<typeof jobSchema>;
export const resumeSchema = z.object({
  id: z.string(), name: z.string().min(1), text: z.string().min(1).max(100000),
  skills: z.array(z.string()), experience: z.array(z.string()), education: z.array(z.string()),
  qualifications: z.array(z.string()), added: z.string(),
});
export type Resume = z.infer<typeof resumeSchema>;
export type Application = { jobId: string; status: Status; updated: string; interview?: string };
export type Filters = { query: string; mode: string; eligibility: string; location: string; salary: string; currency: string; experience: string; industry: string; days: string };
export const initialFilters: Filters = {query: "", mode: "", eligibility: "", location: "", salary: "", currency: "USD", experience: "", industry: "", days: ""};
const skillNames = ["Product Design","Figma","Prototyping","Design Systems","User Research","UX Design","UI Design","HTML","CSS","JavaScript","TypeScript","React","Next.js","Node.js","Python","FastAPI","Django","SQL","PostgreSQL","Supabase","Tailwind CSS","Git","Docker","Kubernetes","AWS","Azure","Communication","Project Management","Data Analysis","Excel","Tableau","Power BI","Go","Rust","C++","C#","Java","Ruby","Rails","Machine Learning","Accessibility","Agile","Copywriting","SEO","Marketing","Customer Success","Stakeholder Management","Storytelling","Wireframing","Interaction Design"];

function termPattern(term: string) {
  return term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
}

export function hasTerm(text: string, term: string) {
  return !!term.trim() && new RegExp(`(^|[^\\p{L}\\p{N}])${termPattern(term)}($|[^\\p{L}\\p{N}])`, "iu").test(text);
}

function hasResumeSkill(text: string, skill: string) {
  const disclaimer = new RegExp(`\\b(?:no experience (?:with|in)|unfamiliar with|currently learning|learning|plan to learn)\\s+(?:the basics of\\s+)?${termPattern(skill)}(?![\\p{L}\\p{N}])`, "iu");
  return text.split(/\r?\n/).some((line) => hasTerm(line, skill) && !disclaimer.test(line));
}

export function extractSkills(text: string) {
  return skillNames.filter((skill) => hasTerm(text, skill));
}

export function analyzeResume(name: string, text: string): Resume {
  const sections = { experience: [] as string[], education: [] as string[], qualifications: [] as string[] };
  const headings: Record<string, keyof typeof sections | null> = {
    experience: "experience", "work experience": "experience", "professional experience": "experience", employment: "experience",
    education: "education", qualifications: "qualifications", certifications: "qualifications", "licenses & certifications": "qualifications",
    skills: null, summary: null, profile: null, projects: null, interests: null,
  };
  let current: keyof typeof sections | null = null;
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const heading = line.toLowerCase().replace(/:$/, "");
    if (Object.hasOwn(headings, heading)) current = headings[heading];
    else if (current) sections[current].push(line);
    else if (/\b(bachelor|master|phd|university|college|B\.Sc\.|M\.Sc\.)\b/i.test(line)) sections.education.push(line);
    else if (/\b(certified|certification|certificate|licen[sc]e)\b/i.test(line)) sections.qualifications.push(line);
  }
  return resumeSchema.parse({id: crypto.randomUUID(), name, text, skills: skillNames.filter((skill) => hasResumeSkill(text, skill)), ...sections, added: new Date().toISOString()});
}

const aliases: Record<string, string> = {ng: "NG", nigeria: "NG", nigerian: "NG", us: "US", usa: "US", "united states": "US", uk: "GB", gb: "GB", "united kingdom": "GB", canada: "CA", ca: "CA", ghana: "GH", gh: "GH", de: "DE", germany: "DE", kenya: "KE", ke: "KE", "south africa": "ZA", za: "ZA"};
export function countryKey(value: string) {
  const name = value.trim().toLowerCase();
  return aliases[name] ?? name.toUpperCase();
}

export function assessEligibility(job: Job, country: string) {
  if (job.countries.length) {
    if (!country.trim()) return { status: "Unclear", reason: "Set your country to check the listed country restrictions." } as const;
    const allowed = job.countries.map(countryKey).includes(countryKey(country));
    return allowed
      ? {status: "Eligible", reason: `The listing includes ${country} in its accepted locations. Confirm any work authorization requirements.`} as const
      : {status: "Restricted", reason: `The listing limits applicants to ${job.countries.join(", ")}.`} as const;
  }
  if (job.eligibility === "Worldwide") return { status: "Eligible", reason: "The listing explicitly accepts applicants worldwide." } as const;
  if (job.eligibility === "Restricted") return { status: "Restricted", reason: "The listing states a location or work authorization restriction. Check it with the employer." } as const;
  return { status: "Unclear", reason: "The listing does not confirm which countries or work authorizations it accepts." } as const;
}

const skillChecks = new WeakMap<Resume, Map<string, boolean>>();

function matchesResume(resume: Resume, skill: string) {
  let checks = skillChecks.get(resume);
  if (!checks) {
    checks = new Map();
    skillChecks.set(resume, checks);
  }
  const key = skill.toLowerCase();
  const cached = checks.get(key);
  if (cached !== undefined) return cached;
  const matches = hasResumeSkill(resume.text, skill);
  checks.set(key, matches);
  return matches;
}

export function matchJob(job: Job, resume?: Resume) {
  const skills = Array.from(new Map((job.skills.length || !job.description ? job.skills : extractSkills(job.description)).map((item) => [item.toLowerCase(), item])).values());
  const matching = resume ? skills.filter((skill) => matchesResume(resume, skill)) : [];
  const missing = resume ? skills.filter((skill) => !matching.includes(skill)) : [];
  const score = resume && skills.length ? Math.round(matching.length / skills.length * 100) : null;
  return { matching, missing, score, skills };
}

export function isOpen(job: Job, now = new Date()) {
  return !job.expires || job.expires >= now.toISOString().slice(0, 10);
}

export function jobIdentity(job: Job) {
  return [job.company, job.title, job.location, job.mode].map((item) => item.trim().toLowerCase().replace(/\s+/g, " ")).join("|");
}

function linkIdentity(value: string) {
  const url = new URL(value);
  for (const key of Array.from(url.searchParams.keys())) {
    if (/^(utm_|ref$|source$|tracking)/i.test(key)) url.searchParams.delete(key);
  }
  url.searchParams.sort();
  return url.hostname.toLowerCase() + url.pathname.replace(/\/$/, "") + url.search;
}

export function mergeJobs(current: Job[], incoming: Job[], now = new Date()) {
  const identities = new Set<string>();
  const links = new Set<string>();
  const jobs: Job[] = [];
  // Existing listings stay available to the tracker after they expire.
  const archived = current.filter((job) => !isOpen(job, now));
  for (const job of [...current, ...incoming]) {
    if (!isOpen(job, now)) continue;
    const identity = jobIdentity(job);
    const link = linkIdentity(job.url);
    if (identities.has(identity) || links.has(link)) continue;
    identities.add(identity);
    links.add(link);
    jobs.push(job);
  }
  jobs.push(...archived);
  return {jobs, added: jobs.length - current.length};
}

export function filterJobs(jobs: Job[], filters: Filters, country: string, now = new Date()) {
  return jobs.filter((job) => {
    const query = filters.query.trim().toLowerCase();
    const postedDays = Math.max(0, Math.floor((Date.parse(now.toISOString().slice(0, 10)) - Date.parse(job.posted)) / 86400000));
    const salary = job.salaryMax ?? job.salaryMin;
    return isOpen(job, now)
      && (!query || [job.title, job.company, job.location, ...job.skills].join(" ").toLowerCase().includes(query))
      && (!filters.mode || job.mode === filters.mode)
      && (!filters.eligibility || assessEligibility(job, country).status === filters.eligibility)
      && (!filters.location || job.location.toLowerCase().includes(filters.location.trim().toLowerCase()))
      && (!filters.salary || (salary != null && (job.currency ?? "USD") === filters.currency && salary >= Number(filters.salary)))
      && (!filters.experience || job.experience === filters.experience)
      && (!filters.industry || job.industry === filters.industry)
      && (!filters.days || postedDays <= Number(filters.days));
  });
}

export function rankJobs(jobs: Job[], country: string, resume?: Resume) {
  const order = {Eligible: 0, Unclear: 1, Restricted: 2};
  const terms = new Set(resume?.text.toLowerCase().match(/[a-z0-9]{3,}/g));
  function relevantTerms(job: Job) {
    return job.title.toLowerCase().match(/[a-z0-9]{3,}/g)?.filter((term) => terms.has(term) && !["and","for","the","with"].includes(term)).length ?? 0;
  }
  return jobs.map((job) => ({job, relevance: relevantTerms(job), match: matchJob(job, resume), eligibility: assessEligibility(job, country)}))
    .sort((a, b) => order[a.eligibility.status] - order[b.eligibility.status] || (b.match.score ?? -1) - (a.match.score ?? -1) || b.relevance - a.relevance || b.job.posted.localeCompare(a.job.posted));
}
