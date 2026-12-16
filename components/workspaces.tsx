"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, BriefcaseBusiness, CalendarDays, Check, Download, FileText, Sparkles, Trash2, Upload } from "lucide-react";
import { applicationDraft } from "@/lib/assistant";
import { statuses, type Application, type Job, type Resume, type Status } from "@/lib/jobs";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";
import { useWorkspace, workspaceSchema, workspaceSnapshot } from "@/lib/store";
import { BrandMark } from "./dashboard";
import { downloadText } from "./dialogs";
import { Button } from "./ui/button";

export function EmptyState({ title,body,action,onAction }: {title:string;body:string;action?:string;onAction?:()=>void}) {
  return <div className="surface empty-state"><span className="stat-icon tint-green"><BriefcaseBusiness size={20}/></span><h3>{title}</h3><p>{body}</p>{action&&<Button variant="primary" onClick={onAction}>{action}<ArrowRight size={15}/></Button>}</div>;
}

export function Tracker({ jobs, applications, onOpen, onDiscover, initialStatus }: {jobs:Job[];applications:Application[];onOpen:(job:Job)=>void;onDiscover:()=>void;initialStatus:string}) {
  const [filter,setFilter]=useState(initialStatus);
  const track=useWorkspace((state)=>state.track), schedule=useWorkspace((state)=>state.schedule);
  const items=applications.filter((app)=>!filter||app.status===filter).sort((a,b)=>b.updated.localeCompare(a.updated));
  return <div className="stack-wide">
    <div className="filter-tabs" aria-label="Application stages">{["",...statuses].map((status)=><button type="button" className={filter===status?"selected":""} aria-pressed={filter===status} onClick={()=>setFilter(status)} key={status}>{status||"All"} <span>{applications.filter((app)=>!status||app.status===status).length}</span></button>)}</div>
    {!items.length && <EmptyState title="No applications here yet" body="Save a job or set its application stage to add it to your tracker." action="Discover jobs" onAction={onDiscover}/>}
    {items.map((app)=>{
      const job=jobs.find((entry)=>entry.id===app.jobId);
      if(!job) return null;
      return <article className="surface tracker-row" key={app.jobId}>
        <BrandMark brand={job.brand} company={job.company}/>
        <div className="tracker-text"><button type="button" className="job-title" onClick={()=>onOpen(job)}>{job.title}</button><p className="muted">{job.company} · {job.location}</p></div>
        {app.status==="Interview" && <label className="inline-field interview-field"><CalendarDays size={15}/> Interview date<input type="datetime-local" aria-label={`Interview date for ${job.title}`} value={app.interview?.slice(0,16)??""} onChange={(event)=>schedule(job.id,event.target.value)}/></label>}
        <select aria-label={`Status for ${job.title}`} value={app.status} onChange={(event)=>track(job,(event.target.value||null) as Status|null)}>
          {statuses.map((status)=><option key={status}>{status}</option>)}<option value="">Remove from tracker</option>
        </select>
      </article>;
    })}
  </div>;
}

export function Resumes({resumes,activeResumeId,onUpload}: {resumes:Resume[];activeResumeId:string;onUpload:()=>void}) {
  const remove=useWorkspace((state)=>state.removeResume), update=useWorkspace((state)=>state.update);
  if(!resumes.length) return <EmptyState title="Add your first resume" body="Create separate resume profiles for each career path." action="Upload resume" onAction={onUpload}/>;
  return <div className="resume-grid">{resumes.map((resume)=><article className="surface resume-card" key={resume.id}>
    <div className="resume-heading"><span className="stat-icon tint-green"><FileText size={20}/></span><div><h3>{resume.name}</h3><p className="muted">{new Date(resume.added).toLocaleDateString()}</p></div><button type="button" className="icon-button" aria-label={`Delete ${resume.name}`} onClick={()=>{if(window.confirm(`Delete ${resume.name}?`)) remove(resume.id);}}><Trash2 size={17}/></button></div>
    <h4>Recognized skills</h4><div className="tag-row">{resume.skills.length ? resume.skills.map((skill)=><span key={skill} className="tag tag-green">{skill}</span>) : <p className="muted">No skills recognized.</p>}</div>
    {(["experience","education","qualifications"] as const).map((section)=><details key={section}><summary>{section} ({resume[section].length})</summary>{resume[section].length ? <ul>{resume[section].map((line,index)=><li key={index}>{line}</li>)}</ul> : <p className="muted">No section text recognized.</p>}</details>)}
    <Button variant={activeResumeId===resume.id?"outline":"primary"} onClick={()=>update({activeResumeId:resume.id})}>{activeResumeId===resume.id?<><Check size={16}/> Active for matching</>:"Use for matching"}</Button>
  </article>)}</div>;
}

export function Assistant({jobs,resumes,activeResumeId,initialJob,localAI,onUpload}: {jobs:Job[];resumes:Resume[];activeResumeId:string;initialJob:string;localAI:boolean;onUpload:()=>void}) {
  const [jobId,setJobId]=useState(initialJob || jobs[0]?.id || "");
  const [resumeId,setResumeId]=useState(activeResumeId || resumes[0]?.id || "");
  const [useAI,setUseAI]=useState(false), [busy,setBusy]=useState(false), [message,setMessage]=useState("");
  const [draft,setDraft]=useState<ReturnType<typeof applicationDraft>>();
  const [document,setDocument]=useState<"resume"|"coverLetter">("resume");
  useEffect(()=>{
    if(!resumeId && activeResumeId)setResumeId(activeResumeId);
    if(!jobId && jobs.length)setJobId(jobs[0].id);
  },[activeResumeId,resumeId,jobId,jobs]);
  if(!resumes.length) return <EmptyState title="Upload a resume to get started" body="JobPilot uses your resume to create grounded application drafts." action="Upload resume" onAction={onUpload}/>;
  if(!jobs.length) return <EmptyState title="Choose a vacancy first" body="Open Discover Jobs to import or find a role."/>;
  async function generate(event:FormEvent) {
    event.preventDefault();
    const job=jobs.find((item)=>item.id===jobId), resume=resumes.find((item)=>item.id===resumeId);
    if(!job||!resume) return;
    setBusy(true);setMessage("");setDraft(undefined);
    try {
      if(!useAI) {setDraft(applicationDraft(job,resume));return;}
      const response=await fetch("/api/assistant",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({job,resume,useAI})});
      const result=await response.json();
      if(!response.ok) throw new Error(result.error);
      setDraft(result);
      setMessage(result.notice);
    } catch(error) {setMessage(error instanceof Error?error.message:"Could not create a draft.");}
    finally {setBusy(false);}
  }
  return <div className="stack-wide">
    <form className="surface workspace-form stack-form" onSubmit={generate}>
      <div className="form-grid"><label>Job<select required value={jobId} onChange={(event)=>{setJobId(event.target.value);setDraft(undefined);}}><option value="">Choose a job</option>{jobs.map((job)=><option value={job.id} key={job.id}>{job.title} · {job.company}</option>)}</select></label>
      <label>Resume<select required value={resumeId} onChange={(event)=>{setResumeId(event.target.value);setDraft(undefined);}}><option value="">Choose a resume</option>{resumes.map((resume)=><option value={resume.id} key={resume.id}>{resume.name}</option>)}</select></label></div>
      {localAI && <label className="check-field"><input type="checkbox" checked={useAI} onChange={(event)=>setUseAI(event.target.checked)}/> Use configured LocalAI to select relevant resume evidence</label>}
      <div><Button type="submit" variant="primary" disabled={busy||!jobs.length}><Sparkles size={16}/>{busy?"Generating…":"Generate drafts"}</Button></div>
      {message && <p role="status" className="muted">{message}</p>}
    </form>
    {draft && <section className="surface workspace-form stack-form">
      <h2>Review application drafts</h2><p className="muted">Review the wording and replace any placeholders before downloading.</p>
      <div className="filter-tabs"><button type="button" className={document==="resume"?"selected":""} onClick={()=>setDocument("resume")}>Tailored resume</button><button type="button" className={document==="coverLetter"?"selected":""} onClick={()=>setDocument("coverLetter")}>Cover letter</button></div>
      <label>{document==="resume"?"Edit tailored resume":"Edit cover letter"}<textarea rows={13} value={draft[document]} onChange={(event)=>setDraft({...draft,[document]:event.target.value})}/></label>
      <div><Button onClick={()=>downloadText(document==="resume"?"tailored-resume.txt":"cover-letter.txt",draft[document])}><Download size={16}/> Download {document==="resume"?"resume":"cover letter"}</Button></div>
      <h3>ATS keywords</h3><div className="tag-row">{draft.keywords.map((keyword)=><span key={keyword} className={`tag ${draft.matching.includes(keyword)?"tag-green":""}`}>{keyword}</span>)}{!draft.keywords.length&&<p className="muted">No recognizable keywords in this listing.</p>}</div>
      <h3>Resume suggestions</h3><ul className="suggestion-list">{draft.suggestions.map((item)=><li key={item}>{item}</li>)}</ul>
    </section>}
  </div>;
}

export function Settings() {
  const country=useWorkspace((state)=>state.country), name=useWorkspace((state)=>state.name);
  const theme=useWorkspace((state)=>state.theme), update=useWorkspace((state)=>state.update), reset=useWorkspace((state)=>state.reset);
  const [message,setMessage]=useState(""), [email,setEmail]=useState(""), [account,setAccount]=useState(""), [busy,setBusy]=useState(false);
  useEffect(()=>{
    const client=getSupabase();
    if(!client) return;
    const {data}=client.auth.onAuthStateChange((_event,session)=>setAccount(session?.user.email??""));
    return ()=>data.subscription.unsubscribe();
  },[]);
  async function accountAction(action:"sign-in"|"sign-up"|"backup"|"restore"|"sign-out"|"delete",password="") {
    const client=getSupabase();
    if(!client) return;
    setBusy(true);setMessage("");
    try {
      if(action==="sign-in"||action==="sign-up"){
        const result=action==="sign-in" ? await client.auth.signInWithPassword({email,password}) : await client.auth.signUp({email,password,options:{emailRedirectTo:window.location.origin}});
        if(result.error) throw result.error;
        setMessage(result.data.session?"Signed in.":"Check your email to confirm your new account.");
        return;
      }
      if(action==="sign-out"){const {error}=await client.auth.signOut();if(error)throw error;setMessage("Signed out. Browser workspace is unchanged.");return;}
      const {data:{user},error:userError}=await client.auth.getUser();
      if(userError || !user) throw new Error("Sign in to use cloud backup.");
      if(action==="backup"){
        if(!window.confirm("Replace the cloud backup with this browser workspace?")) return;
        const {error}=await client.from("jobpilot_workspaces").upsert({user_id:user.id,data:workspaceSnapshot(),updated_at:new Date().toISOString()});
        if(error)throw error;
        setMessage("Workspace backed up.");
      } else if (action==="restore") {
        if(!window.confirm("Replace this browser workspace with the cloud backup?")) return;
        const {data,error}=await client.from("jobpilot_workspaces").select("data").eq("user_id",user.id).maybeSingle();
        if(error)throw error;
        if(!data)throw new Error("No workspace backup found.");
        update(workspaceSchema.parse(data.data));setMessage("Workspace restored.");
      } else {
        if(!window.confirm("Delete your cloud backup?")) return;
        const {error}=await client.from("jobpilot_workspaces").delete().eq("user_id",user.id);
        if(error)throw error;
        setMessage("Cloud backup deleted.");
      }
    } catch(error) {setMessage(error instanceof Error?error.message:typeof error==="object"&&error&&"message" in error?String(error.message):"Account operation failed.");}
    finally {setBusy(false);}
  }
  return <div className="stack-wide settings-stack">
    <form className="surface workspace-form stack-form" onSubmit={(event)=>{event.preventDefault();const data=new FormData(event.currentTarget);update({country:String(data.get("country")).trim(),name:String(data.get("name")).trim()});setMessage("Preferences saved.");}}>
      <h2>Profile and eligibility</h2>
      <div className="form-grid"><label>Display name<input name="name" defaultValue={name} key={name} placeholder="Your name" maxLength={60}/></label><label>Country<input name="country" defaultValue={country} key={country} placeholder="e.g. Nigeria" maxLength={75}/></label></div>
      <label>Appearance<select value={theme} onChange={(event)=>update({theme:event.target.value==="dark"?"dark":"light"})}><option value="light">Light</option><option value="dark">Dark</option></select></label>
      <div><Button type="submit" variant="primary">Save preferences</Button></div>
    </form>
    <section className="surface workspace-form stack-form"><h2>Workspace data</h2><p className="muted">Your uploaded resume files are discarded after extraction. Extracted resume text and job data are stored in this browser. A cloud backup includes that text only when you choose to save it.</p>
      <div className="button-row"><Button onClick={()=>downloadText("jobpilot-workspace.json",JSON.stringify(workspaceSnapshot(),null,2),"application/json")}><Download size={16}/> Export data</Button>
        <Button onClick={()=>{if(window.confirm("Delete this browser workspace?")){reset();setMessage("Browser workspace cleared.");}}}><Trash2 size={16}/> Clear local data</Button></div>
    </section>
    <section className="surface workspace-form stack-form"><h2>Cloud backup</h2>
      {!supabaseConfigured ? <p className="muted">Optional Supabase backup is unavailable on this instance.</p> : account ? <>
        <p className="muted">Signed in as {account}.</p><div className="button-row">
          <Button disabled={busy} onClick={()=>accountAction("backup")}><Upload size={16}/> Back up workspace</Button>
          <Button disabled={busy} onClick={()=>accountAction("restore")}><Download size={16}/> Restore backup</Button>
          <Button disabled={busy} onClick={()=>accountAction("delete")}>Delete backup</Button><Button disabled={busy} onClick={()=>accountAction("sign-out")}>Sign out</Button>
        </div></> : <form className="stack-form" onSubmit={(event)=>{event.preventDefault();const mode=(event.nativeEvent as SubmitEvent).submitter?.getAttribute("value");void accountAction(mode==="sign-up"?"sign-up":"sign-in",String(new FormData(event.currentTarget).get("password")));}}>
          <div className="form-grid"><label>Email<input required type="email" value={email} onChange={(event)=>setEmail(event.target.value)}/></label><label>Password<input required type="password" name="password" minLength={8}/></label></div>
          <div className="button-row"><Button type="submit" value="sign-in" variant="primary" disabled={busy}>Sign in</Button><Button type="submit" value="sign-up" disabled={busy}>Create account</Button></div>
        </form>}
    </section>
    {message&&<p role="status" className="notice">{message}</p>}
  </div>;
}
