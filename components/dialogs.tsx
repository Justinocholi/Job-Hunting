"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight, ArrowUpRight, Download, FileText, Globe2, Sparkles, Upload, X } from "lucide-react";
import { extractSkills, isOpen, assessEligibility, matchJob, statuses, type Job, type Resume, type Status } from "@/lib/jobs";
import { csvTemplate, parseJobsCsv } from "@/lib/csv";
import { BrandMark, EligibilityBadge } from "./dashboard";
import { Button } from "./ui/button";

export function downloadText(name:string, content:string, mime="text/plain") {
  const url=URL.createObjectURL(new Blob([content],{type:`${mime};charset=utf-8`}));
  const link=document.createElement("a");
  link.href=url;
  link.download=name;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}

export function Modal({title,onClose,children}: {title:string;onClose:()=>void;children:ReactNode}) {
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const element=dialog.current;
    element?.showModal();
    return ()=>element?.close();
  },[]);
  return <dialog className="modal" ref={dialog} onCancel={(event)=>{event.preventDefault();onClose();}} onClick={(event)=>{if(event.target===event.currentTarget) onClose();}} aria-label={title}>
    <div className="modal-body">
      <div className="modal-head"><h2>{title}</h2><button type="button" className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={20}/></button></div>
      {children}
    </div>
  </dialog>;
}

export function UploadResume({onClose,onAdd}: {onClose:()=>void;onAdd:(resume:Resume)=>void}) {
  const [busy,setBusy]=useState(false), [error,setError]=useState("");
  return <Modal title="Upload resume" onClose={onClose}>
    <p className="muted">Upload a text-based PDF or DOCX. JobPilot extracts skills, experience, education, and qualifications.</p>
    <form className="stack-form" onSubmit={async (event)=>{
      event.preventDefault();
      const data=new FormData(event.currentTarget);
      setBusy(true);setError("");
      try {
        const response=await fetch("/api/resumes",{method:"POST",body:data});
        const result=await response.json();
        if(!response.ok) throw new Error(result.error);
        onAdd(result);
      } catch (error) {setError(error instanceof Error ? error.message : "Upload failed.");}
      finally {setBusy(false);}
    }}>
      <label>Resume name <input name="name" placeholder="e.g. Product design resume" maxLength={150}/></label>
      <label className="file-field"><Upload size={22}/> Choose a PDF or DOCX <input name="resume" type="file" accept=".pdf,.docx" required/><small>Maximum file size 5 MB</small></label>
      {error && <p role="alert" className="form-error">{error}</p>}
      <div className="modal-actions"><Button onClick={onClose}>Cancel</Button><Button type="submit" variant="primary" disabled={busy}><Upload size={16}/>{busy?"Reading resume…":"Upload resume"}</Button></div>
    </form>
  </Modal>;
}

export function ImportJobs({onClose,onImport}: {onClose:()=>void;onImport:(jobs:Job[])=>number}) {
  const [result,setResult]=useState<{message:string;errors:string[]}>();
  return <Modal title="Import jobs from CSV" onClose={onClose}>
    <p className="muted">Import listings you have permission to use. Include title, company, location, URL, and posting date.</p>
    <Button className="template-button" onClick={()=>downloadText("jobpilot-template.csv",csvTemplate,"text/csv")}><Download size={16}/> Download template</Button>
    <form className="stack-form" onSubmit={async (event)=>{
      event.preventDefault();
      const file=new FormData(event.currentTarget).get("jobs");
      if(!(file instanceof File) || !file.size || file.size>5*1024*1024) {
        setResult({message:"Choose a non-empty CSV under 5 MB.",errors:[]});return;
      }
      try {
        const {jobs,errors}=parseJobsCsv(await file.text());
        const count=onImport(jobs);
        const skipped=jobs.length-count;
        setResult({message:`${count} imported${skipped ? ` · ${skipped} duplicate or expired` : ""}${errors.length ? ` · ${errors.length} import issues` : ""}.`,errors});
      } catch(error) {setResult({message:error instanceof Error ? error.message : "The import failed.",errors:[]});}
    }}>
      <label className="file-field"><Upload size={22}/> Choose a CSV file <input name="jobs" type="file" accept=".csv,text/csv" required/></label>
      {result && <div role="status" className="import-result"><strong>{result.message}</strong>{result.errors.slice(0,8).map((error,index)=><p className="form-error" key={index}>{error}</p>)}</div>}
      <div className="modal-actions"><Button onClick={onClose}>{result ? "Done" : "Cancel"}</Button><Button type="submit" variant="primary"><Upload size={16}/> Import jobs</Button></div>
    </form>
  </Modal>;
}

export function JobDetails({job,resume,country,status,onEdit,onStatus,onClose,onAssist}: {
  job:Job;resume?:Resume;country:string;status?:Status;onEdit:(job:Job)=>void;onStatus:(status:Status|null)=>void;onClose:()=>void;onAssist:()=>void;
}) {
  const eligibility=assessEligibility(job,country), match=matchJob(job,resume);
  const [description,setDescription]=useState(job.description);
  return <Modal title="Job details" onClose={onClose}>
    <div className="detail-heading"><BrandMark brand={job.brand} company={job.company}/><div><h3>{job.title}</h3><p>{job.company} · {job.location} · {job.mode}</p></div></div>
    <div className="detail-meta"><span>{job.type}</span>{job.salary && <span>{job.salary}</span>}<span>Posted {job.posted}</span></div>
    {!isOpen(job) && <p className="notice">This listing is archived.</p>}
    {job.provider==="simplify" && <div className="stack-form">
      <p className="muted">Source <a className="details-link" href="https://github.com/SimplifyJobs/New-Grad-Positions" target="_blank" rel="noreferrer">Simplify and Coder Quad</a>. The feed provides titles and locations. Paste the employer’s requirements to calculate a skill match.</p>
      <label>Job requirements<textarea rows={4} maxLength={30000} value={description} onChange={(event)=>setDescription(event.target.value)}/></label>
      <Button disabled={description.trim()===job.description} onClick={()=>onEdit({...job,description:description.trim(),skills:extractSkills(description)})}>Save requirements</Button>
    </div>}
    <div className="detail-block"><h4><Globe2 size={16}/> Location eligibility</h4><EligibilityBadge status={eligibility.status}/><p>{eligibility.reason}</p></div>
    <div className="detail-block"><h4><Sparkles size={16}/> Skill compatibility</h4>
      {match.score!==null && <strong>{match.score}% skill match</strong>}
      <p>{resume ? match.skills.length ? `${match.matching.length} of ${match.skills.length} listing skills appear in your resume.` : "This listing has no recognizable skill requirements to score." : "Upload a resume to see how your skills compare."}</p>
      {match.matching.length>0 && <div className="tag-row"><strong>Matching</strong>{match.matching.map((skill)=><span className="tag tag-green" key={skill}>{skill}</span>)}</div>}
      {match.missing.length>0 && <div className="tag-row"><strong>Missing</strong>{match.missing.map((skill)=><span className="tag" key={skill}>{skill}</span>)}</div>}
    </div>
    {job.provider!=="simplify" && job.description && <div className="detail-block"><h4><FileText size={16}/> About the role</h4><p className="pre-line">{job.description}</p></div>}
    <label className="inline-field">Tracker status <select aria-label="Tracker status" value={status??""} onChange={(event)=>onStatus((event.target.value||null) as Status|null)}><option value="">Untracked</option>{statuses.map((item)=><option key={item}>{item}</option>)}</select></label>
    {isOpen(job) && <div className="modal-actions"><Button onClick={onAssist}><Sparkles size={16}/> Tailor application <ArrowRight size={15}/></Button><Button asChild variant="primary"><a href={job.url} target="_blank" rel="noreferrer">Apply on website<ArrowUpRight size={16}/></a></Button></div>}
  </Modal>;
}
