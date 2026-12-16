"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownUp, ArrowRight, Bell, BriefcaseBusiness, Check, ChevronDown, ChevronRight,
  Compass, FileText, Globe2, LayoutDashboard, Menu, Moon, Plus, Search, Settings2, SlidersHorizontal,
  Sparkles, Sun, Upload, X,
} from "lucide-react";
import {
  filterJobs, initialFilters, isOpen, modes, rankJobs, type Filters, type Job,
} from "@/lib/jobs";
import { useWorkspace } from "@/lib/store";
import { Button } from "./ui/button";
import { DashboardAside, DashboardHero, JobCard, SectionIntro, Stats, type PageName } from "./dashboard";
import { ImportJobs, JobDetails, UploadResume } from "./dialogs";
import { Assistant, EmptyState, Resumes, Settings, Tracker } from "./workspaces";

const pages = [
  {name:"Dashboard", icon:LayoutDashboard},{name:"Discover Jobs",icon:Compass},{name:"My Applications",icon:BriefcaseBusiness},
  {name:"My Resumes",icon:FileText},{name:"AI Assistant",icon:Sparkles},{name:"Settings",icon:Settings2},
] as const;

const descriptions:Record<Exclude<PageName,"Dashboard">,string>={
  "Discover Jobs":"Search opportunities and check which roles fit your skills and location.",
  "My Applications":"Keep track of roles from your shortlist through to a decision.",
  "My Resumes":"Manage resume profiles for the career paths you’re pursuing.",
  "AI Assistant":"Prepare tailored, editable application documents from your resume.",
  "Settings":"Manage your profile, preferences, and workspace data.",
};

function PilotLogo() {
  return <span className="pilot-logo"><span className="pilot-icon"><Compass size={24} strokeWidth={2.5}/></span><span>Job<span>Pilot</span></span></span>;
}

function Sidebar({page,mobile,country,onNav,onClose}: {page:PageName;mobile:boolean;country:string;onNav:(page:PageName)=>void;onClose:()=>void}) {
  return <>
    {mobile&&<button type="button" className="mobile-overlay" aria-label="Close navigation" onClick={onClose}/>}
    <aside className={`sidebar ${mobile?"sidebar-open":""}`} aria-label="Workspace navigation">
      <button type="button" className="sidebar-brand" onClick={()=>onNav("Dashboard")} aria-label="JobPilot dashboard"><PilotLogo/></button>
      <div className="workspace-switch"><span className="workspace-avatar">J</span><span><strong>Personal workspace</strong><small>Job seeker</small></span></div>
      <p className="nav-label">WORKSPACE</p>
      <nav>{pages.slice(0,5).map(({name,icon:Icon})=><button type="button" className={`nav-button ${name===page?"nav-active":""}`} aria-current={name===page?"page":undefined} onClick={()=>onNav(name)} key={name}><Icon size={19}/><span>{name}</span>{name===page&&<ChevronRight size={15} className="nav-end"/>}</button>)}</nav>
      <p className="nav-label second-label">PREFERENCES</p>
      <nav><button type="button" className={`nav-button ${page==="Settings"?"nav-active":""}`} onClick={()=>onNav("Settings")} aria-current={page==="Settings"?"page":undefined}><Settings2 size={19}/><span>Settings</span></button></nav>
      <div className="sidebar-bottom">
        <button type="button" className="location-card" onClick={()=>onNav("Settings")}><span className="location-icon"><Globe2 size={19}/></span><span><strong>{country||"Set your location"}</strong><small>Eligibility location</small></span><ChevronRight size={15}/></button>
      </div>
    </aside>
  </>;
}

export function JobPilot({localAI,discoveryConfigured}: {localAI:boolean;discoveryConfigured:boolean}) {
  const [ready,setReady]=useState(false);
  const [page,setPage]=useState<PageName>("Dashboard"), [mobile,setMobile]=useState(false);
  const [filters,setFilters]=useState<Filters>(initialFilters), [showFilters,setShowFilters]=useState(false), [sort,setSort]=useState("Best match");
  const [modal,setModal]=useState<"resume"|"import"|null>(null), [detail,setDetail]=useState<Job>();
  const [assistantJob,setAssistantJob]=useState(""), [trackerStatus,setTrackerStatus]=useState("");
  const [quickMenu,setQuickMenu]=useState(false), [alerts,setAlerts]=useState(false);
  const [notice,setNotice]=useState(""), [refreshing,setRefreshing]=useState(false);
  const search=useRef<HTMLInputElement>(null);
  const refreshed=useRef(false);
  const {jobs,resumes,applications,country,name,theme,activeResumeId,update,track,addResume,addJobs,syncBoards}=useWorkspace();
  const [feedError,setFeedError]=useState("");
  const [limit,setLimit]=useState(30);
  const available=useMemo(()=>jobs.filter((job)=>isOpen(job)),[jobs]);
  const allJobs=jobs;
  const resume=resumes.find((entry)=>entry.id===activeResumeId);
  const tracked=Object.values(applications);
  const recommendations=useMemo(()=>rankJobs(available,country,resume),[available,country,resume]);
  const dashboardJobs=recommendations.slice(0,3);
  const discovered=useMemo(()=>rankJobs(filterJobs(available,filters,country),country,resume),[available,filters,country,resume]).slice();
  if(sort==="Newest") discovered.sort((a,b)=>b.job.posted.localeCompare(a.job.posted));
  if(sort==="Highest salary") discovered.sort((a,b)=>((b.job.currency??"USD")===filters.currency?(b.job.salaryMax??b.job.salaryMin??0):0)-((a.job.currency??"USD")===filters.currency?(a.job.salaryMax??a.job.salaryMin??0):0));

  useEffect(()=>{Promise.resolve(useWorkspace.persist.rehydrate()).finally(()=>setReady(true));},[]);
  useEffect(()=>{document.documentElement.dataset.theme=theme;},[theme]);
  useEffect(()=>{
    function keyboard(event:KeyboardEvent) {
      if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==="k"){event.preventDefault();search.current?.focus();}
    }
    document.addEventListener("keydown",keyboard);
    return ()=>document.removeEventListener("keydown",keyboard);
  },[]);
  useEffect(()=>{
    if(!notice)return;
    const timer=setTimeout(()=>setNotice(""),6500);
    return ()=>clearTimeout(timer);
  },[notice]);
  const refresh=useCallback(async (announce:boolean)=>{
    setRefreshing(true);setFeedError("");
    try {
      const response=await fetch("/api/discovery");
      const result=await response.json();
      if(!response.ok)throw new Error(result.unavailable?.length?`Could not refresh ${result.unavailable.join(", ")}.`:"Job feeds could not be refreshed.");
      if(!result.configured){if(announce)setNotice("Configure authorized job boards or import a CSV.");return;}
      const count=syncBoards(result.boards);
      if(result.unavailable.length)setFeedError("Unable to refresh " + result.unavailable.join(", "));
      if(announce)setNotice(`${count} new listing${count===1?"":"s"} found.${result.unavailable.length?` Unable to refresh ${result.unavailable.join(", ")}.`:""}`);
    } catch(error) {setFeedError(error instanceof Error?error.message:"Refresh failed.");}
    finally {setRefreshing(false);}
  },[syncBoards]);
  useEffect(()=>{
    if(ready&&discoveryConfigured&&!refreshed.current){refreshed.current=true;void refresh(false);}
  },[ready,discoveryConfigured,refresh]);

  useEffect(()=>{
    if(!ready || !discoveryConfigured)return;
    const timer=setInterval(()=>{if(!document.hidden)void refresh(false);}, 30*60*1000);
    return ()=>clearInterval(timer);
  },[ready,discoveryConfigured,refresh]);

  const emptyJobs=refreshing ? <p role="status">Checking job feeds…</p> :
    <EmptyState title="No open jobs yet" body="Import a CSV of vacancies to start matching and tracking." action={page==="Dashboard"?"Import CSV":undefined} onAction={()=>setModal("import")}/>;
  function navigate(next:PageName) {
    setPage(next);setMobile(false);setQuickMenu(false);setAlerts(false);
    if(next==="My Applications")setTrackerStatus("");
    if(next==="Discover Jobs"){setFilters(initialFilters);setSort("Best match");}
    if(next==="AI Assistant")setAssistantJob("");
    window.scrollTo({top:0});
  }
  function changeFilter<K extends keyof Filters>(key:K,value:Filters[K]) {
    setLimit(30);
    setFilters((previous)=>({...previous,[key]:value}));
  }
  function save(job:Job) {
    const previous=applications[job.id]?.status;
    if(previous&&previous!=="Saved"){setNotice(`This job is already tracked as ${previous.toLowerCase()}.`);return;}
    track(job,previous?null:"Saved");
    setNotice(previous?"Job removed from saved jobs.":"Job saved to your applications.");
  }
  function jobCard(job:Job) {
    return <JobCard key={job.id} job={job} resume={resume} country={country} saved={!!applications[job.id]} onOpen={()=>setDetail(job)} onSave={()=>save(job)}/>;
  }
  const firstName=name.trim().split(/\s+/)[0];
  const displayName=name||"Job seeker";
  const filterCount=Object.entries(filters).filter(([key,value])=>key!=="query"&&key!=="currency"&&value).length;
  const industries=Array.from(new Set(available.map((job)=>job.industry))).sort();
  const experience=Array.from(new Set(available.map((job)=>job.experience))).sort();
  return <div className="shell">
    <Sidebar page={page} mobile={mobile} country={country} onNav={navigate} onClose={()=>setMobile(false)}/>
    <div className="main-shell">
      <header className="topbar">
        <div className="breadcrumbs"><button type="button" className="icon-button mobile-menu" aria-label="Open navigation" onClick={()=>setMobile(true)}><Menu size={22}/></button><span className="breadcrumb-workspace">Workspace</span><ChevronRight size={14} className="breadcrumb-divider"/><strong>{page}</strong></div>
        <div className="top-controls">
          <form className="header-search" role="search" onSubmit={(event)=>{event.preventDefault();const value=search.current?.value??"";navigate("Discover Jobs");setFilters({...initialFilters,query:value});}}>
            <Search size={16}/><input aria-label="Search jobs" ref={search} placeholder="Search jobs…"/><kbd>⌘ K</kbd>
          </form>
          <button type="button" className="icon-button theme-button" aria-label={theme==="dark"?"Switch to light mode":"Switch to dark mode"} onClick={()=>update({theme:theme==="dark"?"light":"dark"})}>{theme==="dark"?<Sun size={19}/>:<Moon size={19}/>}</button>
          <div className="popover-anchor"><button type="button" className="icon-button bell-button" aria-label="Notifications" aria-expanded={alerts} onClick={()=>{setAlerts(!alerts);setQuickMenu(false);}}><Bell size={19}/>{tracked.length>0&&<i/>}</button>
            {alerts&&<div className="popover notification-pop"><strong>Recent updates</strong>{tracked.length ? tracked.slice().sort((a,b)=>b.updated.localeCompare(a.updated)).slice(0,4).map((app)=><p key={app.jobId}>{app.status} · {allJobs.find((job)=>job.id===app.jobId)?.title??"Job"}</p>) : <p>Updates will appear as you track jobs.</p>}<button className="details-link" type="button" onClick={()=>navigate("My Applications")}>View applications <ArrowRight size={14}/></button></div>}
          </div>
          <span className="topbar-rule"/>
          <button type="button" className="profile-button" aria-label="Profile settings" onClick={()=>navigate("Settings")}><span className="profile-avatar">{displayName.charAt(0).toUpperCase()}</span><ChevronDown size={14}/></button>
        </div>
      </header>
      <main className="content">
        <div className="page-heading">
          <div><h1>{page==="Dashboard"?(firstName?`Welcome back, ${firstName}!`:"Job search dashboard"):page}</h1><p>{page==="Dashboard"?"Here’s what’s happening with your job search today.":descriptions[page]}</p></div>
          {page==="Dashboard"&&<div className="popover-anchor quick-anchor"><Button onClick={()=>{setQuickMenu(!quickMenu);setAlerts(false);}} aria-expanded={quickMenu}><Plus size={17}/> Quick actions <ChevronDown size={14}/></Button>{quickMenu&&<div className="popover quick-pop"><button type="button" onClick={()=>{setQuickMenu(false);setModal("resume");}}><FileText size={16}/> Upload resume</button><button type="button" onClick={()=>{setQuickMenu(false);setModal("import");}}><Upload size={16}/> Import CSV</button><button type="button" onClick={()=>navigate("My Applications")}><BriefcaseBusiness size={16}/> View tracker</button></div>}</div>}
          {page==="Discover Jobs"&&<div className="button-row"><Button onClick={()=>setModal("import")}><Upload size={16}/> Import CSV</Button>{discoveryConfigured&&<Button variant="primary" onClick={()=>refresh(true)} disabled={refreshing}>{refreshing?"Refreshing…":"Refresh feeds"}</Button>}</div>}
          {page==="My Resumes"&&<Button variant="primary" onClick={()=>setModal("resume")}><Upload size={16}/> Upload resume</Button>}
        </div>
        {feedError && <div role="alert" className="notice">{feedError} Showing available workspace data. <Button disabled={refreshing} onClick={()=>refresh(true)}>Retry</Button></div>}
        {page==="Dashboard"&&<>
          <DashboardHero onDiscover={()=>navigate("Discover Jobs")} onUpload={()=>setModal("resume")}/>
          <Stats jobs={available} applications={tracked} onNavigate={navigate} onNew={()=>{navigate("Discover Jobs");setFilters({...initialFilters,days:"7"});setSort("Newest");}} onSaved={()=>{navigate("My Applications");setTrackerStatus("Saved");}}/>
          <div className="dashboard-grid">
            <section className="recommended">
              <div className="section-head"><SectionIntro icon="sparkles" title={resume?"Recommended jobs":"Recent openings"} description={resume?"Ranked by location eligibility, skill coverage and title relevance.":"Upload a resume for personalized ranking."}/><Button onClick={()=>navigate("Discover Jobs")}>View all jobs <ArrowRight size={15}/></Button></div>
              {!available.length && emptyJobs}
              <div className="job-list">{dashboardJobs.map(({job})=>jobCard(job))}</div>
            </section>
            <DashboardAside jobs={allJobs} applications={tracked} resume={resume} onResume={()=>resume?navigate("My Resumes"):setModal("resume")} onTrack={()=>navigate("My Applications")} country={country}/>
          </div>
        </>}
        {page==="Discover Jobs"&&<div className="stack-wide">
          <div className="surface discovery-controls">
            <div className="discovery-bar"><label className="search-field"><Search size={18}/><input aria-label="Filter by title, company, or skill" placeholder="Search job title, company, or skill" value={filters.query} onChange={(event)=>changeFilter("query",event.target.value)}/></label><Button onClick={()=>setShowFilters(!showFilters)} aria-expanded={showFilters}><SlidersHorizontal size={16}/> Filters {filterCount>0&&`(${filterCount})`}</Button></div>
            <div className="filter-tabs">{["",...modes].map((mode)=><button key={mode} type="button" className={filters.mode===mode?"selected":""} aria-pressed={filters.mode===mode} onClick={()=>changeFilter("mode",mode)}>{mode||"All jobs"}</button>)}</div>
            {showFilters&&<div className="filter-panel"><div className="form-grid filter-grid">
              <label>Location<input value={filters.location} placeholder="City, country or region" onChange={(event)=>changeFilter("location",event.target.value)}/></label>
              <label>Eligibility<select value={filters.eligibility} onChange={(event)=>changeFilter("eligibility",event.target.value)}><option value="">Any eligibility</option>{["Eligible","Restricted","Unclear"].map((status)=><option key={status}>{status}</option>)}</select></label>
              <label>Minimum annual salary<input type="number" min="0" value={filters.salary} onChange={(event)=>changeFilter("salary",event.target.value)}/></label>
              <label>Salary currency<select value={filters.currency} onChange={(event)=>changeFilter("currency",event.target.value)}>{Array.from(new Set(["USD","GBP","EUR","NGN",...available.flatMap((job)=>job.currency?[job.currency]:[])])).map((currency)=><option key={currency}>{currency}</option>)}</select></label>
              <label>Experience<select value={filters.experience} onChange={(event)=>changeFilter("experience",event.target.value)}><option value="">Any level</option>{experience.map((value)=><option key={value}>{value}</option>)}</select></label>
              <label>Industry<select value={filters.industry} onChange={(event)=>changeFilter("industry",event.target.value)}><option value="">Any industry</option>{industries.map((value)=><option key={value}>{value}</option>)}</select></label>
              <label>Posting date<select value={filters.days} onChange={(event)=>changeFilter("days",event.target.value)}><option value="">Any time</option><option value="1">Last 24 hours</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option></select></label>
            </div><Button onClick={()=>setFilters(initialFilters)}>Clear filters</Button></div>}
          </div>
          <div className="results-top"><p><strong>{discovered.length}</strong> {discovered.length===1?"job":"jobs"}</p><label className="inline-field"><ArrowDownUp size={15}/> <select aria-label="Sort jobs" value={sort} onChange={(event)=>setSort(event.target.value)}>{["Best match","Newest","Highest salary"].map((value)=><option key={value}>{value}</option>)}</select></label></div>
          {!available.length?emptyJobs:discovered.length?<><div className="job-list discover-list">{discovered.slice(0,limit).map(({job})=>jobCard(job))}</div>{limit<discovered.length && <Button onClick={()=>setLimit(limit+30)}>Show more jobs</Button>}</>:<EmptyState title="No jobs match these filters" body="Try a different search or clear your filters." action="Clear filters" onAction={()=>setFilters(initialFilters)}/>}
        </div>}
        {page==="My Applications"&&<Tracker key={trackerStatus} initialStatus={trackerStatus} jobs={allJobs} applications={tracked} onOpen={setDetail} onDiscover={()=>navigate("Discover Jobs")}/>}
        {page==="My Resumes"&&<Resumes resumes={resumes} activeResumeId={activeResumeId} onUpload={()=>setModal("resume")}/>}
        {page==="AI Assistant"&&<Assistant key={assistantJob} jobs={available} resumes={resumes} activeResumeId={activeResumeId} initialJob={assistantJob} localAI={localAI} onUpload={()=>setModal("resume")}/>}
        {page==="Settings"&&<Settings/>}
      </main>
    </div>
    {modal==="resume"&&<UploadResume onClose={()=>setModal(null)} onAdd={(entry)=>{addResume(entry);setModal(null);setNotice("Resume uploaded. Job ranking is updated.");}}/>}
    {modal==="import"&&<ImportJobs onClose={()=>setModal(null)} onImport={(entries)=>{setPage("Discover Jobs");setFilters(initialFilters);setSort("Best match");return addJobs(entries);}}/>}
    {detail&&<JobDetails job={detail} resume={resume} country={country} status={applications[detail.id]?.status} onEdit={(updated)=>{
      update({jobs:jobs.map((job)=>job.id===updated.id?updated:job)});
      setDetail(updated);
    }} onStatus={(status)=>track(detail,status)} onClose={()=>setDetail(undefined)} onAssist={()=>{setAssistantJob(detail.id);setDetail(undefined);setPage("AI Assistant");window.scrollTo({top:0});}}/>}
    {notice&&<div className="toast" role="status"><Check size={17}/>{notice}<button type="button" aria-label="Dismiss message" onClick={()=>setNotice("")}><X size={16}/></button></div>}
  </div>;
}
