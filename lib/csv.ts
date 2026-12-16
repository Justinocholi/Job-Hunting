import Papa from "papaparse";
import { jobSchema, type Job } from "./jobs";

const split = (value = "") => value.split(/[|;]/).map((part) => part.trim()).filter(Boolean);
const number = (value = "") => value.trim() ? Number(value.trim()) : undefined;
const pick = <T extends string>(value: string, options: readonly T[], fallback: T) =>
  value ? options.find((option) => option.toLowerCase() === value.toLowerCase()) ?? value : fallback;

export function parseJobsCsv(content: string) {
  const parsed = Papa.parse<Record<string, string>>(content, {header:true, skipEmptyLines:"greedy", transformHeader:(header) => header.trim().toLowerCase().replace(/\s+/g, "_"), transform:(value) => value.trim()});
  const malformed = new Set(parsed.errors.flatMap((error) => error.row === undefined ? [] : [error.row]));
  const jobs: Job[] = [];
  const errors = parsed.errors.map((error) => error.row === undefined ? error.message : `Row ${error.row + 2}: ${error.message}`);
  if (parsed.data.length > 2000) throw new Error("Import up to 2,000 rows at a time.");
  parsed.data.forEach((row, index) => {
    if (malformed.has(index)) return;
    const result = jobSchema.safeParse({
      id: crypto.randomUUID(), company: row.company, title: row.title, location: row.location,
      url: row.url, mode: pick(row.mode, ["Remote","Hybrid","Onsite","Unspecified"], "Unspecified"),
      salary: row.salary ?? "", salaryMin: number(row.salary_min), salaryMax: number(row.salary_max),
      currency: row.currency?.toUpperCase() || undefined, posted: row.posted, expires: row.expires || undefined,
      experience: row.experience || "Unspecified", industry: row.industry || "Unspecified", type: row.type || "Unspecified",
      description: row.description ?? "", eligibility: pick(row.eligibility, ["Worldwide","Restricted","Unclear"], "Unclear"),
      countries: split(row.countries), skills: split(row.skills),
    });
    if (result.success && (result.data.salaryMin ?? 0) <= (result.data.salaryMax ?? Infinity)) jobs.push(result.data);
    else errors.push(`Row ${index + 2}: ${result.success ? "Salary range is reversed." : result.error.issues.map((issue) => issue.path.join(".")).join(", ")}`);
  });
  return { jobs, errors };
}

export const csvTemplate = "title,company,location,mode,salary,salary_min,salary_max,currency,posted,experience,industry,type,description,url,eligibility,countries,skills,expires\n";
