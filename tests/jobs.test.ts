import assert from "node:assert/strict";
import {test} from "node:test";
import {applicationDraft, selectEvidence} from "../lib/assistant";
import {csvTemplate, parseJobsCsv} from "../lib/csv";
import {fetchBoard, listedEligibility, listedMode} from "../lib/discovery";
import {analyzeResume, assessEligibility, filterJobs, initialFilters, isOpen, matchJob, mergeJobs, rankJobs, type Job} from "../lib/jobs";

const now=new Date("2026-07-10");
const job:Job={id:"one",company:"Test Studio",title:"Design Engineer",location:"London",mode:"Hybrid", salary:"£70k–£90k",salaryMin:70000,salaryMax:90000,currency:"GBP",posted:"2026-07-08",experience:"Senior",industry:"Design",type:"Full-time",description:"React, Figma, and accessibility.",url:"https://example.com/careers/one",eligibility:"Restricted",countries:["Nigeria"],skills:["React","Figma","Accessibility"]};
const resume=analyzeResume("Design","Jordan Sample\nExperience\nBuilt a React component library.\nEducation\nExample University\nCertifications\nDesign Certificate\nSkills\nFigma, C++ and interaction design.");

test("parses resume sections and scores listing skills independently of location",()=>{
  assert.deepEqual(resume.experience,["Built a React component library."]);
  assert.deepEqual(resume.education,["Example University"]);
  assert.deepEqual(resume.qualifications,["Design Certificate"]);
  assert.ok(resume.skills.includes("C++"));
  assert.equal(matchJob(job,resume).score,67);
  assert.deepEqual(matchJob(job,resume).missing,["Accessibility"]);
  assert.equal(assessEligibility(job,"NG").status,"Eligible");
  assert.equal(assessEligibility(job,"Ghana").status,"Restricted");
  assert.equal(assessEligibility(job,"").status,"Unclear");
  assert.equal(assessEligibility({...job,countries:[],eligibility:"Unclear"},"NG").status,"Unclear");
  assert.equal(matchJob(job).score,null);
  const learner=analyzeResume("Learning","Jordan Sample\nCurrently learning React.\nNo experience with Figma.");
  assert.deepEqual(matchJob(job,learner).matching,[]);
});

test("ranks eligible opportunities first and filters by actual job attributes",()=>{
  const other={...job,id:"two",mode:"Remote" as const,location:"Worldwide",eligibility:"Worldwide" as const,countries:[],skills:["React"]};
  assert.deepEqual(rankJobs([job,other],"Ghana",resume).map((entry)=>entry.job.id),["two","one"]);
  assert.deepEqual(filterJobs([job,other],{...initialFilters,query:"ENGINEER",mode:"Hybrid",eligibility:"Eligible",location:"london",salary:"85000",currency:"GBP",experience:"Senior",industry:"Design",days:"3"},"Nigeria",now),[job]);
  assert.equal(filterJobs([job],{...initialFilters,salary:"85000",currency:"USD"},"Nigeria",now).length,0);
  assert.equal(filterJobs([job],{...initialFilters,days:"1"},"Nigeria",now).length,0);
});

test("CSV validates URLs, reports bad rows and deduplicates or excludes expired listings",()=>{
  const csv=csvTemplate+
    "Engineer,Example,Remote,remote,USD 120k,120000,130000,USD,2026-07-09,Senior,Technology,Full-time,React needed,https://example.com/jobs/1,Restricted,Nigeria|Ghana,React|Figma,2026-07-30\n"+
    "Engineer,Example,Remote,remote,USD 120k,120000,130000,USD,2026-07-09,Senior,Technology,Full-time,React needed,https://example.com/jobs/1?utm_source=x,Restricted,Nigeria|Ghana,React|Figma,2026-07-30\n"+
    "Analyst,Example,Remote,remote,,0,0,USD,2026-06-09,Senior,Technology,Full-time,React needed,https://example.com/jobs/2,Unclear,,,2026-07-01\n"+
    "Wrong,Example,Remote,remote,,0,0,USD,2026-07-09,Senior,Technology,Full-time,React needed,javascript:alert(1),Unclear,,,\n";
  const parsed=parseJobsCsv(csv);
  assert.equal(parsed.errors.length,1);
  assert.equal(parsed.jobs.length,3);
  assert.equal(mergeJobs([],parsed.jobs,now).added,1);
  assert.equal(isOpen(parsed.jobs[2],now),false);
  const reopened = {...parsed.jobs[2],id:"new",expires:"2026-07-31"};
  assert.equal(mergeJobs([parsed.jobs[2]],[reopened],now).added,1);
  assert.equal(assessEligibility(parsed.jobs[0],"Ghana").status,"Eligible");
});

test("drafts retain sourced evidence and omit invented qualifications",()=>{
  const draft=applicationDraft(job,resume,["Made up work history","Built a React component library."]);
  assert.ok(draft.resume.includes("React, Figma"));
  assert.ok(draft.coverLetter.includes("Built a React component library."));
  assert.ok(!draft.coverLetter.includes("Made up work history"));
  assert.deepEqual(draft.missing,["Accessibility"]);
  assert.ok(draft.suggestions.join(" ").includes("substantiate"));
});

test("public board adapters normalize data and require explicit worldwide language",async (context)=>{
  assert.equal(listedEligibility("Remote role in Europe"),"Unclear");
  assert.equal(listedEligibility("Remote worldwide. Candidates must reside in France."),"Restricted");
  assert.equal(listedEligibility("Remote – Worldwide"),"Worldwide");
  assert.equal(listedMode("New York"),"Unspecified");
  const stub=context.mock.method(globalThis,"fetch",async (url:string)=>{
    if(url.includes("greenhouse")) return Response.json({jobs:[{id:1,title:"Engineer",location:{name:"Remote – Worldwide"},absolute_url:"https://example.com/apply",first_published:"2026-07-01",content:"&lt;p&gt;Build with TypeScript.&lt;/p&gt;"}]});
    return Response.json([{id:"two",text:"Designer",hostedUrl:"https://example.com/design",workplaceType:"hybrid",categories:{location:"London"},descriptionPlain:"Prototyping with Figma"}]);
  });
  const greenhouse=await fetchBoard({provider:"greenhouse",board:"example",company:"Example"});
  const lever=await fetchBoard({provider:"lever",board:"example",company:"Example"});
  assert.equal(stub.mock.calls.length,2);
  assert.equal(greenhouse[0].eligibility,"Worldwide");
  assert.deepEqual(greenhouse[0].skills,["TypeScript"]);
  assert.equal(lever[0].mode,"Hybrid");
  assert.equal(lever[0].eligibility,"Unclear");
});

test("LocalAI can select real evidence but cannot add model-authored statements",async (context)=>{
  const defaults=[process.env.LOCALAI_BASE_URL,process.env.LOCALAI_MODEL];
  process.env.LOCALAI_BASE_URL="http://localhost:8090";
  process.env.LOCALAI_MODEL="test";
  context.after(()=>{
    if(defaults[0]===undefined)delete process.env.LOCALAI_BASE_URL;else process.env.LOCALAI_BASE_URL=defaults[0];
    if(defaults[1]===undefined)delete process.env.LOCALAI_MODEL;else process.env.LOCALAI_MODEL=defaults[1];
  });
  context.mock.method(globalThis,"fetch",async ()=>Response.json({choices:[{message:{content:'[0, 99, "invented", 0]'}}]}));
  assert.deepEqual(await selectEvidence(job,resume),["Built a React component library."]);
});

test("public openings exclude hidden, inactive and stale listings and honor country limits",async ()=>{
  const {recentOpenings}=await import("../lib/openings");
  const recent={id:"123",active:true,is_visible:true,date_posted:now.getTime()/1000-3600,
    company_name:"Studio",title:"Developer",locations:["Remote in USA"],category:"Software",url:"https://example.com/123"};
  const vacancies=recentOpenings([recent,{...recent,active:false},{...recent,is_visible:false},
    {...recent,date_posted:1},{...recent,url:"javascript:void(0)"}],now.getTime());
  assert.equal(vacancies.length,1);
  assert.equal(assessEligibility(vacancies[0],"Nigeria").status,"Restricted");
  assert.equal(matchJob(vacancies[0],resume).score,null);
});
