import { create } from "zustand";
import { persist } from "zustand/middleware";
import { z } from "zod";
import { jobSchema, resumeSchema, statuses, mergeJobs, type Job, type Resume, type Application, type Status } from "./jobs";

export const workspaceSchema = z.object({
  jobs:z.array(jobSchema).transform((jobs) => jobs.filter((job) => !job.id.startsWith("demo-"))), resumes:z.array(resumeSchema), activeResumeId:z.string(), country:z.string(), name:z.string(),
  applications:z.record(z.string(), z.object({jobId:z.string(), status:z.enum(statuses), updated:z.string(), interview:z.string().optional()})).transform((entries) => Object.fromEntries(Object.entries(entries).filter(([,app]) => !app.jobId.startsWith("demo-")))),
  theme:z.enum(["light","dark"]),
});
type Workspace = z.infer<typeof workspaceSchema>;
type State = Workspace & {
  addResume: (resume:Resume) => void; removeResume:(id:string) => void;
  addJobs:(jobs:Job[]) => number;
  syncBoards:(boards:{prefix:string; jobs:Job[]}[]) => number;
  track:(job:Job,status:Status|null) => void;
  schedule:(jobId:string,date:string) => void;
  update:(patch:Partial<Workspace>) => void;
  reset:() => void;
};

const defaults: Workspace = {jobs:[], resumes:[], activeResumeId:"", applications:{}, country:"Nigeria", name:"", theme:"light"};
export const useWorkspace = create<State>()(persist((set, get) => ({
  ...defaults,
  addResume:(resume) => set((state) => ({resumes:[resume,...state.resumes], activeResumeId:resume.id})),
  removeResume:(id) => set((state) => {
    const resumes = state.resumes.filter((resume) => resume.id !== id);
    return {resumes, activeResumeId:state.activeResumeId === id ? resumes[0]?.id ?? "" : state.activeResumeId};
  }),
  addJobs:(incoming) => {
    const result = mergeJobs(get().jobs,incoming);
    set({jobs:result.jobs});
    return result.added;
  },
  syncBoards:(boards) => {
    const {jobs, applications} = get();
    const previousIds = new Set(jobs.map((job) => job.id));
    const refreshed = new Map(boards.flatMap((board) => board.jobs.map((job) => [job.id, job] as const)));
    const retained = jobs.flatMap((job) => {
      const fresh = refreshed.get(job.id);
      if (fresh) {
        if (fresh.provider === "simplify" && job.description) {
          return [{...fresh, description:job.description, skills:job.skills}];
        }
        return [fresh];
      }
      if (!boards.some((board) => job.id.startsWith(board.prefix))) return [job];
      return applications[job.id] ? [{...job, expires:"1970-01-01"}] : [];
    });
    const merged = mergeJobs(retained,Array.from(refreshed.values()));
    set({jobs:merged.jobs});
    return merged.jobs.filter((job) => !previousIds.has(job.id)).length;
  },
  track:(job,status) => set((state) => {
    const applications = {...state.applications};
    if (!status) delete applications[job.id];
    else applications[job.id] = {jobId:job.id,status,updated:new Date().toISOString(), ...(status === "Interview" && {interview:applications[job.id]?.interview})};
    return { applications, jobs:status && !state.jobs.some((item) => item.id === job.id) ? [...state.jobs,job] : state.jobs };
  }),
  schedule:(jobId,interview) => set((state) => ({applications:{...state.applications, [jobId]:{...state.applications[jobId], interview, updated:new Date().toISOString()}}})),
  update:(patch) => set(patch),
  reset:() => set(defaults),
}), {name:"jobpilot-workspace-v1", skipHydration:true,
  merge:(stored,current) => {
    const parsed = workspaceSchema.safeParse(stored);
    return parsed.success ? {...current,...parsed.data} : current;
  }}));

export function workspaceSnapshot() {
  return workspaceSchema.parse(useWorkspace.getState());
}

export type { Application };
