"use client";

import {
  Activity, ArrowDown, ArrowRight, ArrowUpRight, Bookmark, BriefcaseBusiness, CalendarDays, Check,
  CircleHelp, Compass, FileText, Globe2, Layers, MapPin, Send, Sparkles, Target, TrendingUp,
} from "lucide-react";
import type { Application, Job, Resume } from "@/lib/jobs";
import { assessEligibility, matchJob } from "@/lib/jobs";
import { Button } from "./ui/button";

export type PageName = "Dashboard" | "Discover Jobs" | "My Applications" | "My Resumes" | "AI Assistant" | "Settings";

export function BrandMark({brand, company}: {brand?:string;company:string}) {
  if (brand === "figma") return <span className="company-mark figma" aria-hidden="true"><span className="figma-shape"><i/><i/><i/><i/><i/></span></span>;
  if (brand === "linear") return <span className="company-mark linear" aria-hidden="true"><span className="linear-glyph"/></span>;
  if (brand === "notion") return <span className="company-mark notion" aria-hidden="true"><b>N</b></span>;
  if (brand === "vercel") return <span className="company-mark vercel" aria-hidden="true"><i/></span>;
  return <span className={`company-mark ${brand ?? "generic"}`} aria-hidden="true">{company.trim().charAt(0).toUpperCase()}</span>;
}

export function age(iso: string) {
  const today = new Date().toISOString().slice(0,10);
  const days = Math.max(0, Math.round((Date.parse(today) - Date.parse(iso.slice(0,10))) / 86400000));
  return days === 0 ? "Today" : days === 1 ? "Yesterday" : `${days}d ago`;
}

export function dateTime(value: string) {
  return new Date(value).toLocaleString(undefined,{dateStyle:"medium",timeStyle:"short"});
}

export function EligibilityBadge({status}: {status:ReturnType<typeof assessEligibility>["status"]}) {
  const Icon = status === "Eligible" ? Check : status === "Restricted" ? MapPin : CircleHelp;
  return <span className={`eligibility eligibility-${status.toLowerCase()}`}><Icon size={12}/>{status}</span>;
}

export function JobCard({job,resume,country,saved,onOpen,onSave}: {
  job:Job;resume?:Resume;country:string;saved:boolean;onOpen:()=>void;onSave:()=>void;
}) {
  const match=matchJob(job,resume);
  const eligibility=assessEligibility(job,country);
  return <article className="job-card">
    <div className="job-main">
      <BrandMark brand={job.brand} company={job.company}/>
      <div className="job-text">
        <button type="button" className="job-title" onClick={onOpen}>{job.title}</button>
        <p className="job-company">{job.company}</p>
        <div className="job-meta"><span><MapPin size={13}/>{job.location}</span><span><BriefcaseBusiness size={13}/>{job.type}</span>{job.salary && <span><span className="dollar">$</span>{job.salary}</span>}</div>
      </div>
      <div className="card-controls">
        <span className={`match-badge ${match.score === null ? "no-score" : match.score < 70 ? "score-low" : match.score < 90 ? "score-mid" : ""}`} title={match.sample ? "Example compatibility score" : "Resume skill compatibility"}><Sparkles size={13}/>{match.score === null ? "No score" : `${match.score}% match`}</span>
        <button type="button" className={`icon-button bookmark-button ${saved ? "is-saved" : ""}`} aria-label={saved ? `Unsave ${job.title}` : `Save ${job.title}`} aria-pressed={saved} onClick={onSave}><Bookmark size={17}/></button>
      </div>
    </div>
    <div className="job-footer"><div><EligibilityBadge status={eligibility.status}/><span className="job-age">{age(job.posted)}</span></div><button type="button" className="details-link" onClick={onOpen}>View details <ArrowUpRight size={14}/></button>{!job.id.startsWith("demo-") && <a className="card-apply" href={job.url} target="_blank" rel="noreferrer">Apply <ArrowUpRight size={13}/></a>}</div>
  </article>;
}

function HeroArt() {
  return <div className="hero-art" aria-hidden="true">
    <div className="hero-orbit orbit-outer"/><div className="hero-orbit orbit-middle"/><div className="hero-orbit orbit-inner"/>
    <div className="hero-cross cross-top">+</div><div className="hero-cross cross-bottom">+</div><div className="hero-cross cross-right">✦</div>
    <div className="hero-dot dot-one"/><div className="hero-dot dot-two"/>
    <div className="hero-float float-back"><div/><div/><div/></div>
    <div className="hero-float float-main"><span className="float-icon"><Target size={23} strokeWidth={1.9}/></span><span className="float-lines"><i/><i/><i/></span><span className="float-check"><Check size={12}/></span></div>
    <div className="hero-float float-small"><Sparkles size={19}/></div>
  </div>;
}

export function DashboardHero({onDiscover,onUpload}: {onDiscover:()=>void;onUpload:()=>void}) {
  return <section className="hero">
    <HeroArt/>
    <div className="hero-content">
      <div className="hero-label"><Sparkles size={13}/> YOUR AI CAREER COPILOT</div>
      <h2>Find the right job, faster.</h2>
      <p>Discover opportunities that match your skills, check your eligibility, and move your job search forward.</p>
      <div className="hero-actions">
        <Button variant="primary" onClick={onDiscover}><Compass size={16}/> Explore jobs <ArrowRight size={15}/></Button>
        <Button className="hero-secondary" onClick={onUpload}><FileText size={16}/> Upload resume</Button>
      </div>
    </div>
  </section>;
}

export function Stats({jobs,applications,onNavigate,onNew,onSaved}: {jobs:Job[];applications:Application[];onNavigate:(page:PageName)=>void;onNew:()=>void;onSaved:()=>void}) {
  const recent=jobs.filter((job) => ["Today","Yesterday","2d ago","3d ago","4d ago","5d ago","6d ago","7d ago"].includes(age(job.posted))).length;
  const list = [
    {label:"New opportunities", value:recent, icon:BriefcaseBusiness, color:"green", sub:"Posted in the last 7 days", onClick:onNew},
    {label:"Saved jobs", value:applications.filter((app)=>app.status==="Saved").length, icon:Bookmark, color:"blue", sub:"On your shortlist", onClick:onSaved},
    {label:"Applications", value:applications.filter((app)=>app.status!=="Saved").length, icon:Send, color:"purple", sub:"Across all stages", onClick:()=>onNavigate("My Applications")},
    {label:"Upcoming interviews", value:applications.filter((app)=>app.status==="Interview" && app.interview && Date.parse(app.interview)>=Date.now()).length, icon:CalendarDays, color:"orange", sub:"Scheduled interviews", onClick:()=>onNavigate("My Applications")},
  ];
  return <div className="stats-grid">{list.map(({label,value,icon:Icon,color,sub,onClick}) =>
    <button type="button" className="stat surface" key={label} onClick={onClick}>
      <div className="stat-top"><span className={`stat-icon tint-${color}`}><Icon size={18}/></span><ArrowUpRight size={15} className="stat-arrow"/></div>
      <span className="stat-label">{label}</span><strong>{value}</strong><span className="stat-sub">{sub}</span>
    </button>)}</div>;
}

export function DashboardAside({applications,jobs,resume,onResume,onTrack,country}:{
  applications:Application[];jobs:Job[];resume?:Resume;onResume:()=>void;onTrack:()=>void;country:string;
}) {
  const active=applications.slice().sort((a,b)=>b.updated.localeCompare(a.updated)).slice(0,3);
  const upcoming=applications.filter((app)=>app.status==="Interview" && app.interview && Date.parse(app.interview)>=Date.now())
    .sort((a,b)=>a.interview!.localeCompare(b.interview!)).slice(0,2);
  return <aside className="right-column">
    <section className="surface aside-card">
      <div className="aside-heading"><span className="aside-symbol tint-green"><FileText size={17}/></span><h3>Resume profile</h3></div>
      <p>{resume ? <><strong>{resume.name}</strong><br/>{resume.skills.length} recognized skills</> : "Add your resume to unlock personalized job matches and see where your skills fit."}</p>
      <Button className="aside-action" onClick={onResume}>{resume ? "Manage resumes" : "Upload resume"}<ArrowRight size={15}/></Button>
    </section>
    <section className="surface aside-card">
      <div className="aside-heading"><span className="aside-symbol tint-orange"><CalendarDays size={17}/></span><h3>Upcoming interviews</h3></div>
      {upcoming.length ? <ul className="activity-list">{upcoming.map((app)=><li key={app.jobId}><CalendarDays size={15}/><div><strong>{jobs.find((job)=>job.id===app.jobId)?.company ?? "Interview"}</strong><span>{dateTime(app.interview!)}</span></div></li>)}</ul>
        : <p>No interviews scheduled yet. Add a date from your application tracker.</p>}
    </section>
    <section className="surface aside-card">
      <div className="aside-heading"><span className="aside-symbol tint-purple"><Activity size={17}/></span><h3>Recent activity</h3></div>
      {active.length ? <ul className="activity-list">{active.map((app)=><li key={app.jobId}><Layers size={15}/><div><strong>{app.status} · {jobs.find((job)=>job.id===app.jobId)?.company ?? "Job"}</strong><span>{age(app.updated)}</span></div></li>)}</ul>
        : <p>Save a job or update an application to see it here.</p>}
      <button type="button" className="details-link activity-link" onClick={onTrack}>View activity <ArrowRight size={14}/></button>
    </section>
    <div className="location-note"><Globe2 size={15}/> Checking eligibility for <strong>{country || "your location"}</strong></div>
  </aside>;
}

export function SectionIntro({icon, title, description}: {icon:"sparkles"|"trend"|"sort";title:string;description:string}) {
  const Icon=icon==="sparkles"?Sparkles:icon==="trend"?TrendingUp:ArrowDown;
  return <div className="section-intro"><div className="section-title"><Icon size={21}/><h2>{title}</h2></div><p>{description}</p></div>;
}
