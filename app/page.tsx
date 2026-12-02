"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient, type User } from "@supabase/supabase-js";
import { Activity, ArrowUpRight, BriefcaseBusiness, Check, ChevronDown, Cloud, FileText, Globe2, LayoutGrid, LoaderCircle, LogOut, MapPin, Moon, Plus, RefreshCw, Search, Send, Settings2, Sun, Trash2, WandSparkles, X } from "lucide-react";
import type { CandidateProfile, FormField, Job, TrackedApplication } from "@/lib/types";
import { EMPTY_PROFILE } from "@/lib/types";

type View = "home" | "search" | "pipeline" | "workspace";
type AIConfig = { provider:string; apiKey:string; model:string };
type CloudConfig = { url:string; key:string };
const STORE = { profile:"aiapply.profile.v2", apps:"aiapply.apps.v2", saved:"aiapply.saved.v2", ai:"aiapply.ai.v2", cloud:"aiapply.cloud.v2", sources:"aiapply.sources.v2", agent:"aiapply.agent.v2", theme:"aiapply.theme.v2",language:"aiapply.language.v2" };
const DEFAULT_AI:AIConfig = { provider:"openrouter",apiKey:"",model:"openrouter/free" };
const DEFAULT_CLOUD:CloudConfig = { url:process.env.NEXT_PUBLIC_SUPABASE_URL||"",key:process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY||"" };
function read<T>(key:string,fallback:T):T { try { const value=localStorage.getItem(key); return value?JSON.parse(value) as T:fallback; } catch { return fallback; } }
function makeId() { return crypto.randomUUID?.()||String(Date.now()+Math.random()); }
function shortDate(value?:string) { if(!value)return "Date not supplied"; const date=new Date(value); return Number.isNaN(date.getTime())?"Date not supplied":date.toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"}); }
function statusLabel(value:TrackedApplication["status"]) { return ({saved:"Saved",prepared:"In preparation",applied:"Applied",interview:"Interview",offer:"Offer",rejected:"Closed"} as Record<string,string>)[value]; }

export default function Home() {
 const [view,setView]=useState<View>("home");
 const [profile,setProfile]=useState<CandidateProfile>(EMPTY_PROFILE);
 const [apps,setApps]=useState<TrackedApplication[]>([]);
 const [saved,setSaved]=useState<Job[]>([]);
 const [ai,setAI]=useState<AIConfig>(DEFAULT_AI);
 const [adzuna,setAdzuna]=useState({appId:"",appKey:""});
 const [cloud,setCloud]=useState<CloudConfig>(DEFAULT_CLOUD);
 const [sources,setSources]=useState("");
 const [query,setQuery]=useState("AI / machine learning intern");
 const [location,setLocation]=useState("India");
 const [seniority,setSeniority]=useState("any");
 const [employment,setEmployment]=useState("any");
 const [remoteOnly,setRemoteOnly]=useState(false);
 const [jobs,setJobs]=useState<Job[]>([]);
 const [loading,setLoading]=useState(false);
 const [errors,setErrors]=useState<{source:string;error:string}[]>([]);
 const [notice,setNotice]=useState("");
 const [filter,setFilter]=useState("all");
 const [agentUrl,setAgentUrl]=useState("http://127.0.0.1:8787");
 const [agentToken,setAgentToken]=useState("");
 const [agentState,setAgentState]=useState("unknown");
 const [formFields,setFormFields]=useState<FormField[]>([]);
 const [formTitle,setFormTitle]=useState("");
 const [activeApplicationId,setActiveApplicationId]=useState("");
 const [formBusy,setFormBusy]=useState(false);
 const [draft,setDraft]=useState("");
 const [interviewJob,setInterviewJob]=useState<Job|null>(null);\n const [interviewAnswer,setInterviewAnswer]=useState("");
 const [busy,setBusy]=useState(false);
 const [theme,setTheme]=useState<"light"|"dark">("light");
 const [outputLanguage,setOutputLanguage]=useState("English");
 const [ready,setReady]=useState(false);
 const [user,setUser]=useState<User|null>(null);
 const [email,setEmail]=useState("");
 const [authBusy,setAuthBusy]=useState(false);
 const [cloudReady,setCloudReady]=useState(false);
 const [lastSynced,setLastSynced]=useState("");

 const supabase=useMemo(()=>{
  if(!cloud.url||!cloud.key)return null;
  try{return createClient(new URL(cloud.url).origin,cloud.key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});}catch{return null;}
 },[cloud.url,cloud.key]);

 useEffect(()=>{
  setProfile(read(STORE.profile,EMPTY_PROFILE));setApps(read(STORE.apps,[]));setSaved(read(STORE.saved,[]));
  const savedAI=read(STORE.ai,DEFAULT_AI);savedAI.apiKey=sessionStorage.getItem("aiapply.ai.key")||"";setAI(savedAI);setAdzuna({appId:sessionStorage.getItem("aiapply.adzuna.id")||"",appKey:sessionStorage.getItem("aiapply.adzuna.key")||""});
  setCloud(read(STORE.cloud,DEFAULT_CLOUD));setSources(read(STORE.sources,""));
  const agent=read(STORE.agent,{url:"http://127.0.0.1:8787"});setAgentUrl(agent.url);setAgentToken(sessionStorage.getItem("aiapply.agent.token")||"");
  setTheme(read<"light"|"dark">(STORE.theme,"light"));setOutputLanguage(read(STORE.language,"English"));setReady(true);
 },[]);
 useEffect(()=>{if(!ready)return;localStorage.setItem(STORE.profile,JSON.stringify(profile));},[profile,ready]);
 useEffect(()=>{if(!ready)return;localStorage.setItem(STORE.apps,JSON.stringify(apps));},[apps,ready]);
 useEffect(()=>{if(!ready)return;localStorage.setItem(STORE.saved,JSON.stringify(saved));},[saved,ready]);
 useEffect(()=>{if(!ready)return;const {apiKey,...safe}=ai;localStorage.setItem(STORE.ai,JSON.stringify(safe));if(apiKey)sessionStorage.setItem("aiapply.ai.key",apiKey);else sessionStorage.removeItem("aiapply.ai.key");},[ai,ready]);
 useEffect(()=>{if(!ready)return;localStorage.setItem(STORE.cloud,JSON.stringify(cloud));},[cloud,ready]);
 useEffect(()=>{if(!ready)return;if(adzuna.appId)sessionStorage.setItem("aiapply.adzuna.id",adzuna.appId);else sessionStorage.removeItem("aiapply.adzuna.id");if(adzuna.appKey)sessionStorage.setItem("aiapply.adzuna.key",adzuna.appKey);else sessionStorage.removeItem("aiapply.adzuna.key");},[adzuna,ready]);
 useEffect(()=>{if(!ready)return;localStorage.setItem(STORE.sources,sources);},[sources,ready]);
 useEffect(()=>{if(!ready)return;localStorage.setItem(STORE.agent,JSON.stringify({url:agentUrl}));if(agentToken)sessionStorage.setItem("aiapply.agent.token",agentToken);else sessionStorage.removeItem("aiapply.agent.token");},[agentUrl,agentToken,ready]);
 useEffect(()=>{if(!ready)return;localStorage.setItem(STORE.theme,JSON.stringify(theme));document.documentElement.dataset.theme=theme;},[theme,ready]);
 useEffect(()=>{if(!ready)return;localStorage.setItem(STORE.language,JSON.stringify(outputLanguage));},[outputLanguage,ready]);
 useEffect(()=>{if(!notice)return;const timer=window.setTimeout(()=>setNotice(""),3800);return()=>window.clearTimeout(timer);},[notice]);

 useEffect(()=>{
  if(!supabase||!ready){setUser(null);setCloudReady(false);return;}
  let alive=true;
  supabase.auth.getSession().then(({data})=>{if(alive)setUser(data.session?.user||null);});
  const {data:listener}=supabase.auth.onAuthStateChange((_event,session)=>{if(alive){setUser(session?.user||null);if(!session)setCloudReady(false);}});
  return()=>{alive=false;listener.subscription.unsubscribe();};
 },[supabase,ready]);

 useEffect(()=>{
  if(!supabase||!user||!ready)return;
  let cancelled=false;setCloudReady(false);
  (async()=>{
   const {data,error}=await supabase.from("user_workspace").select("profile,applications,saved_jobs,updated_at").eq("user_id",user.id).maybeSingle();
   if(cancelled)return;
   if(error){setNotice("Cloud database is not ready. Run supabase/schema.sql first, then sign in again.");return;}
   if(data){setProfile((data.profile as CandidateProfile)||EMPTY_PROFILE);setApps((data.applications as TrackedApplication[])||[]);setSaved((data.saved_jobs as Job[])||[]);setLastSynced(data.updated_at||"");}
   else{const {error:insertError}=await supabase.from("user_workspace").upsert({user_id:user.id,profile,applications:apps,saved_jobs:saved,updated_at:new Date().toISOString()},{onConflict:"user_id"});if(insertError){setNotice("Could not initialise cloud workspace: "+insertError.message);return;}}
   setCloudReady(true);
  })();
  return()=>{cancelled=true;};
 },[supabase,user,ready]);

 useEffect(()=>{
  if(!supabase||!user||!cloudReady)return;
  const timer=window.setTimeout(async()=>{
   const {error}=await supabase.from("user_workspace").upsert({user_id:user.id,profile,applications:apps,saved_jobs:saved,updated_at:new Date().toISOString()},{onConflict:"user_id"});
   if(!error)setLastSynced(new Date().toISOString());else setNotice("Cloud sync paused: "+error.message);
  },1400);
  return()=>window.clearTimeout(timer);
 },[supabase,user,cloudReady,profile,apps,saved]);

 const counts=useMemo(()=>({
  saved:apps.filter(app=>app.status==="saved").length,
  prepared:apps.filter(app=>app.status==="prepared").length,
  applied:apps.filter(app=>["applied","interview","offer","rejected"].includes(app.status)).length,
  interviews:apps.filter(app=>app.status==="interview").length
 }),[apps]);
 const notify=(message:string)=>setNotice(message);
 const updateProfile=(key:keyof CandidateProfile,value:string)=>setProfile(current=>({...current,[key]:value}));

 async function searchJobs(){
  setLoading(true);setErrors([]);
  try{
   const response=await fetch("/api/jobs",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({
    query,location,seniority,employmentType:employment,remoteOnly,
    sources:sources.split(/[\n,]+/).map(value=>value.trim()).filter(Boolean),adzuna,limit:80
   })});
   const data=await response.json();if(!response.ok)throw new Error(data.error||"Search failed");
   setJobs(data.jobs||[]);setErrors(data.errors||[]);setView("search");
   notify("Found "+(data.jobs||[]).length+" roles from "+data.sourcesChecked+" sources.");
  }catch(error){notify(error instanceof Error?error.message:"Job search failed.");}
  finally{setLoading(false);}
 }
 function saveJob(job:Job){
  setSaved(current=>current.some(item=>item.id===job.id)?current:[job,...current]);
  setApps(current=>current.some(app=>app.job.id===job.id)?current:[{id:makeId(),job,status:"saved",createdAt:new Date().toISOString(),notes:""},...current]);
  notify("Role added to your shortlist.");
 }
 function updateStatus(applicationId:string,status:TrackedApplication["status"]){
  setApps(current=>current.map(app=>app.id===applicationId?{...app,status,updatedAt:new Date().toISOString()}:app));
 }
 function removeApplication(applicationId:string){
  if(!window.confirm("Remove this opportunity from your tracker?"))return;
  const application=apps.find(app=>app.id===applicationId);
  setApps(current=>current.filter(app=>app.id!==applicationId));
  if(application)setSaved(current=>current.filter(job=>job.id!==application.job.id));
 }
 async function aiTask(kind:"match"|"cover"|"resume"|"interview"|"feedback"|"ats"|"translate",job:Job){
  const local=ai.provider==="ollama";
  if(!local&&!ai.apiKey.trim()){setView("workspace");notify("Add an AI provider key in Profile & tools.");return;}
  if(!profile.fullName||!profile.resumeText){setView("workspace");notify("Add your name and resume text before generating materials.");return;}
  setBusy(true);setDraft("");if(kind==="interview"){setInterviewJob(job);setInterviewAnswer("");}else if(kind!=="feedback"){setInterviewJob(null);setInterviewAnswer("");}
  const instruction=kind==="match"?"Evaluate fit. Return a score with evidence-backed strengths, missing requirements and an apply/skip recommendation.":kind==="cover"?"Write a specific, concise cover letter using only candidate facts. Do not invent achievements.":kind==="resume"?"Suggest precise resume edits and a role-specific summary. Never add skills or experience not present in the source resume.":kind==="interview"?"Build a role-specific interview practice pack with technical and behavioural questions, answer frameworks grounded only in candidate facts, a revision checklist and thoughtful questions to ask the interviewer. Do not invent achievements.":kind==="ats"?"Run an ATS resume scan against this job. Score keyword alignment, evidence, readability, section structure and missing requirements. Give actionable edits, but never claim a guaranteed ATS pass or invent qualifications.":kind==="feedback"?"Evaluate this interview answer: "+interviewAnswer+". Give direct feedback on relevance, structure, specificity, clarity and authenticity. Suggest a stronger version using only candidate facts, then ask one follow-up question.":"Translate the candidate resume and professional summary into "+outputLanguage+". Preserve factual meaning, dates, names and technical terms. Do not add qualifications or claims.";
  try{
   const headers:Record<string,string>={"Content-Type":"application/json"};if(local)headers.Authorization="Bearer "+agentToken;
   const response=await fetch(local?agentUrl+"/ai":"/api/ai",{method:"POST",headers,body:JSON.stringify({
    provider:ai.provider,apiKey:ai.apiKey,model:ai.model,
    system:"You are a rigorous career editor. Never invent candidate facts, dates, qualifications, employers, projects or metrics. Mark unknown information instead of guessing.",
    prompt:instruction+"\n\nCANDIDATE:\n"+JSON.stringify(profile)+"\n\nROLE:\n"+JSON.stringify(job)
   })});
   const data=await response.json();if(!response.ok)throw new Error(data.error||"AI request failed");
   setDraft(data.content);notify("Draft ready. Check every statement before using it.");
  }catch(error){notify(error instanceof Error?error.message:"AI request failed.");}
  finally{setBusy(false);}
 }
 async function agentRequest(path:string,method="GET",payload?:unknown){
  const response=await fetch(agentUrl+path,{method,headers:{Authorization:"Bearer "+agentToken,...(payload?{"Content-Type":"application/json"}:{})},...(payload?{body:JSON.stringify(payload)}:{})});
  const data=await response.json();if(!response.ok)throw new Error(data.error||"Local agent request failed");return data;
 }
 async function checkAgent(){
  try{await agentRequest("/health");setAgentState("online");notify("Local browser companion is reachable.");}
  catch{setAgentState("offline");notify("Start the Windows companion and verify its access token.");}
 }
 async function openApplication(job:Job,applicationId?:string){
  try{await agentRequest("/open","POST",{url:job.applyUrl||job.url,profile});if(applicationId)setActiveApplicationId(applicationId);setAgentState("online");setFormFields([]);setFormTitle("");notify("Application opened. Inspect the first step when ready.");}
  catch(error){setActiveApplicationId("");setAgentState("offline");notify(error instanceof Error?error.message:"Could not open application.");}
 }
 async function inspectForm(){
  setFormBusy(true);
  try{const data=await agentRequest("/form/inspect");setFormFields(data.fields||[]);setFormTitle(data.title||"Application form");notify("Found "+(data.fields||[]).length+" visible fields on this step.");}
  catch(error){notify(error instanceof Error?error.message:"Could not inspect this form.");}
  finally{setFormBusy(false);}
 }
 async function fillForm(){
  setFormBusy(true);
  try{const data=await agentRequest("/form/fill","POST",{profile});notify("Filled "+(data.filled||0)+" safe fields. "+(data.skipped||0)+" need your review.");await inspectForm();}
  catch(error){notify(error instanceof Error?error.message:"Could not fill this step.");}
  finally{setFormBusy(false);}
 }
 async function advanceForm(){
  setFormBusy(true);
  try{
   const data=await agentRequest("/form/advance","POST",{profile});
   setFormFields(data.fields||[]);setFormTitle(data.title||"Application form");
   notify(data.advanced?"Filled "+data.filled+" fields and moved to the next step. Review the new fields.":"Filled "+data.filled+" fields. No safe Next button found; continue manually.");
  }catch(error){notify(error instanceof Error?error.message:"Could not advance this step.");}
  finally{setFormBusy(false);}
 }
 async function submitApplication(){
  if(!activeApplicationId){notify("Open an application from your log first.");return;}
  if(!window.confirm("This sends the application to the employer. Confirm that you reviewed every answer, document and declaration. Continue?"))return;
  setFormBusy(true);
  try{
   const data=await agentRequest("/form/submit","POST",{});
   if(data.confirmationDetected){
    setApps(current=>current.map(app=>app.id===activeApplicationId?{...app,status:"applied",confirmation:data.message,updatedAt:new Date().toISOString()}:app));
    notify("Employer confirmation detected. The application was marked as applied.");
    setActiveApplicationId("");
   }else{
    setActiveApplicationId("");
    notify(data.message||"Submit control clicked. Verify the employer confirmation before updating the tracker.");
   }
  }catch(error){notify(error instanceof Error?error.message:"Final submission was not completed.");}
  finally{setFormBusy(false);}
 }
 async function signIn(){
  if(!supabase){notify("Add a valid Supabase project URL and anon key first.");return;}
  if(!email.includes("@")){notify("Enter a valid email address.");return;}
  setAuthBusy(true);
  try{const {error}=await supabase.auth.signInWithOtp({email,options:{emailRedirectTo:window.location.origin}});if(error)throw error;notify("Sign-in link sent. Open the email on this device.");}
  catch(error){notify(error instanceof Error?error.message:"Could not send sign-in link.");}
  finally{setAuthBusy(false);}
 }
 async function signOut(){if(supabase)await supabase.auth.signOut();setUser(null);setCloudReady(false);notify("Signed out. Your local copy remains on this device.");}

 const nav=[
  {id:"home" as View,label:"My search",icon:LayoutGrid},
  {id:"search" as View,label:"Find roles",icon:Search},
  {id:"pipeline" as View,label:"Application log",icon:BriefcaseBusiness,count:apps.length},
  {id:"workspace" as View,label:"Profile & tools",icon:Settings2}
 ];
 const heading:Record<View,string>={home:"Make the next move count.",search:"Roles worth your time.",pipeline:"Keep every application moving.",workspace:"Your career workspace."};

 function JobRow({job}:{job:Job}){
  const isSaved=saved.some(item=>item.id===job.id);
  return <article className="job-row">
   <div className="job-main">
    <div className="job-company-line"><span className="source-mark">{job.source.slice(0,1)}</span><span>{job.company}</span><span className="source-separator">/</span><span>{job.source}</span></div>
    <h3>{job.title}</h3>
    <div className="job-meta"><span><MapPin size={13}/>{job.location}</span>{job.employmentType&&<span>{job.employmentType}</span>}{job.seniority&&<span>{job.seniority}</span>}{job.salary&&<span>{job.salary}</span>}</div>
    {job.description&&<p className="job-description">{job.description.slice(0,260)}{job.description.length>260?"…":""}</p>}
   </div>
   <div className="job-actions">
    <a className="text-link" href={job.sourceUrl||job.url} target="_blank" rel="noreferrer">Source: {job.source} <ArrowUpRight size={13}/></a>{job.applyUrl!==(job.sourceUrl||job.url)&&<a className="text-link" href={job.applyUrl} target="_blank" rel="noreferrer">Apply on site <ArrowUpRight size={13}/></a>}
    <button className="button button-quiet" onClick={()=>aiTask("match",job)} disabled={busy}>Fit review</button><details className="job-tools"><summary>Prepare materials <ChevronDown size={12}/></summary><div><button onClick={()=>aiTask("cover",job)} disabled={busy}>Draft cover letter</button><button onClick={()=>aiTask("resume",job)} disabled={busy}>Suggest resume edits</button><button onClick={()=>aiTask("ats",job)} disabled={busy}>ATS resume scan</button><button onClick={()=>aiTask("interview",job)} disabled={busy}>Interview preparation</button><button onClick={()=>aiTask("translate",job)} disabled={busy}>Translate resume</button></div></details>
    <button className="button button-primary" onClick={()=>saveJob(job)} disabled={isSaved}>{isSaved?"In shortlist":"Save role"}</button>
   </div>
  </article>;
 }

 return <div className="product-shell">
  <aside className="rail">
   <button className="wordmark" onClick={()=>setView("home")} aria-label="AIapply home"><span className="wordmark-symbol">a.</span><span>AIapply</span></button>
   <div className="rail-caption">YOUR CAREER DESK</div>
   <nav className="rail-nav" aria-label="Main navigation">
    {nav.map(item=><button key={item.id} className={view===item.id?"rail-link selected":"rail-link"} onClick={()=>setView(item.id)}><item.icon size={17}/><span>{item.label}</span>{item.count?<small>{item.count}</small>:null}</button>)}
   </nav>
   <div className="rail-bottom">
    <div className="rail-status"><span className={agentState==="online"?"status-indicator on":"status-indicator"}/><div><strong>{agentState==="online"?"Browser companion ready":"Local browser companion"}</strong><small>Runs on your computer</small></div></div>
    <button className="rail-profile" onClick={()=>setView("workspace")}><span className="avatar-mark">{profile.fullName?profile.fullName.trim().slice(0,1).toUpperCase():"Y"}</span><span><strong>{profile.fullName||"Set up your profile"}</strong><small>{user?user.email:"Local workspace"}</small></span><ChevronDown size={15}/></button>
   </div>
  </aside>

  <main className="work-area">
   <header className="masthead">
    <div className="masthead-left"><span className="crumb">AIapply <span>/</span> {nav.find(item=>item.id===view)?.label}</span><h1>{heading[view]}</h1></div>
    <div className="masthead-actions">
     <button className="icon-button" onClick={()=>setTheme(theme==="light"?"dark":"light")} aria-label={theme==="light"?"Switch to dark theme":"Switch to light theme"}>{theme==="light"?<Moon size={17}/>:<Sun size={17}/>}</button>
     <button className="button button-outline" onClick={()=>setView("workspace")}>Settings</button>
     <button className="button button-primary" onClick={()=>setView("search")}><Search size={15}/> Find a role</button>
    </div>
   </header>

   {view==="home"&&<div className="view-stack">
    <section className="opening">
     <div className="opening-copy"><span className="section-index">01 / THE SEARCH</span><h2>Good work deserves<br/><em>a better search.</em></h2><p>One place to find relevant openings, understand the fit, prepare honest applications and keep the follow-through visible.</p><button className="button button-primary" onClick={()=>setView("search")}>Search public job feeds <ArrowUpRight size={15}/></button></div>
     <div className="opening-side"><div className="opening-note"><span className="note-mark">A</span><p>Start with your skills.<br/>Follow the evidence.</p></div><div className="opening-rule"/><div className="opening-foot"><span>YOUR CURRENT PIPELINE</span><strong>{String(apps.length).padStart(2,"0")} <small>roles tracked</small></strong></div></div>
    </section>
    <section className="pipeline-strip" aria-label="Application counts">
     <div><span>SHORTLISTED</span><strong>{counts.saved}</strong><small>Roles to consider</small></div><div><span>IN PREPARATION</span><strong>{counts.prepared}</strong><small>Materials in progress</small></div><div><span>SUBMITTED</span><strong>{counts.applied}</strong><small>Marked as applied</small></div><div><span>INTERVIEWS</span><strong>{counts.interviews}</strong><small>Conversations ahead</small></div>
    </section>
    <section className="home-columns">
     <div className="recent-panel"><div className="section-heading-row"><div><span className="section-index">02 / FOLLOW THROUGH</span><h2>Recently in motion</h2></div><button className="text-link" onClick={()=>setView("pipeline")}>Open application log <ArrowUpRight size={14}/></button></div>
      {apps.length?<div className="compact-list">{apps.slice(0,5).map(app=><div className="compact-row" key={app.id}><div><strong>{app.job.title}</strong><span>{app.job.company} · {shortDate(app.updatedAt||app.createdAt)}</span></div><span className={"stage stage-"+app.status}>{statusLabel(app.status)}</span></div>)}</div>:<div className="empty-copy"><p>No roles in the log yet.</p><span>Save a listing and it will appear here with its next action.</span><button className="text-link" onClick={()=>setView("search")}>Look for your first role <ArrowUpRight size={13}/></button></div>}
     </div>
     <aside className="setup-panel"><span className="section-index">03 / YOUR MATERIALS</span><h2>Set up once.<br/>Use it thoughtfully.</h2><p>Your profile helps score roles and prepare consistent application materials without making up experience.</p>
      <div className="setup-check"><span className={profile.fullName&&profile.resumeText?"check-box done":"check-box"}>{profile.fullName&&profile.resumeText?<Check size={12}/>:"1"}</span><div><strong>Candidate profile</strong><small>{profile.fullName&&profile.resumeText?"Name and resume added":"Add your details and resume"}</small></div></div>
      <div className="setup-check"><span className={ai.apiKey||ai.provider==="ollama"?"check-box done":"check-box"}>{ai.apiKey||ai.provider==="ollama"?<Check size={12}/>:"2"}</span><div><strong>Writing assistant</strong><small>{ai.apiKey||ai.provider==="ollama"?"Provider selected":"Connect a model or use local Ollama"}</small></div></div>
      <div className="setup-check"><span className={user?"check-box done":"check-box"}>{user?<Check size={12}/>:"3"}</span><div><strong>Multi-device sync</strong><small>{user?"Signed in":"Optional Supabase account"}</small></div></div>
      <button className="button button-outline full-width" onClick={()=>setView("workspace")}>Open your workspace <ArrowUpRight size={14}/></button>
     </aside>
    </section>
    {draft&&<section className="draft-panel"><div className="section-heading-row"><h2>AI workbench</h2><button className="icon-button" onClick={()=>setDraft("")} aria-label="Close draft"><X size={16}/></button></div><pre>{draft}</pre>{interviewJob&&<div className="interview-response"><label><span>YOUR ANSWER TO THE INTERVIEW QUESTION</span><textarea value={interviewAnswer} onChange={event=>setInterviewAnswer(event.target.value)} placeholder="Write or paste your answer here. The reviewer will assess it against your real profile." rows={5}/></label><button className="button button-primary" onClick={()=>aiTask("feedback",interviewJob)} disabled={busy||!interviewAnswer.trim()}>{busy?<LoaderCircle size={14} className="spin"/>:<Check size={14}/>} Review my answer</button></div>}</section>}
   </div>}

   {view==="search"&&<div className="view-stack">
    <section className="search-console">
     <div className="section-heading-row"><div><span className="section-index">LIVE JOB SOURCES</span><h2>What kind of work are you looking for?</h2><p>Search public feeds first. Add company career boards only when you want more targeted results.</p></div><span className="feed-stamp"><Globe2 size={14}/> 5 public feeds{adzuna.appId&&adzuna.appKey&&/india|united states|usa|united kingdom|uk|canada|australia|germany|singapore|france|new zealand|south africa|brazil|mexico|italy|spain|poland|netherlands/i.test(location)?" + Adzuna":""}</span></div>
     <div className="search-fields">
      <label className="search-query"><span>ROLE, SKILL OR KEYWORD</span><input value={query} onChange={event=>setQuery(event.target.value)} onKeyDown={event=>{if(event.key==="Enter")searchJobs();}} placeholder="e.g. machine learning intern"/></label>
      <label><span>LOCATION</span><input value={location} onChange={event=>setLocation(event.target.value)} onKeyDown={event=>{if(event.key==="Enter")searchJobs();}} placeholder="India, Remote, worldwide"/></label>
      <button className="button button-primary search-submit" onClick={searchJobs} disabled={loading}>{loading?<LoaderCircle size={16} className="spin"/>:<Search size={16}/>} Search roles</button>
     </div>
     <div className="filter-row">
      <label><span>LEVEL</span><select value={seniority} onChange={event=>setSeniority(event.target.value)}><option value="any">Any level</option><option value="entry-level">Entry level</option><option value="intern">Internship</option><option value="mid-level">Mid-level</option></select></label>
      <label><span>TYPE</span><select value={employment} onChange={event=>setEmployment(event.target.value)}><option value="any">Any type</option><option value="intern">Internship</option><option value="full time">Full-time</option><option value="part time">Part-time</option><option value="contract">Contract</option></select></label>
      <label className="remote-toggle"><input type="checkbox" checked={remoteOnly} onChange={event=>setRemoteOnly(event.target.checked)}/><span>Remote only</span></label>
      <details className="source-options"><summary>Company boards <ChevronDown size={13}/></summary><textarea value={sources} onChange={event=>setSources(event.target.value)} placeholder={"Optional: Greenhouse, Lever, Ashby, Workable, SmartRecruiters, Recruitee or Workday URLs, one per line."}/></details>
     </div>
    </section>
    <div className="results-head"><div><span className="section-index">MATCHING LISTINGS</span><h2>{jobs.length?jobs.length+" roles found":"Your results will appear here"}</h2><p>Listings retain their source and application link. Check eligibility on the employer's site.</p></div><button className="button button-outline" onClick={searchJobs} disabled={loading}><RefreshCw size={14}/> Refresh search</button></div>
    {errors.length>0&&<div className="source-errors" role="status"><strong>Some feeds did not respond.</strong>{errors.map(error=><p key={error.source}>{error.source}: {error.error}</p>)}</div>}
    {loading?<div className="loading-state"><LoaderCircle className="spin" size={22}/><p>Checking public job feeds and company boards…</p></div>:jobs.length?<div className="job-list">{jobs.map(job=><JobRow key={job.id} job={job}/>)}</div>:<div className="empty-copy search-empty"><Search size={22}/><p>No results loaded.</p><span>Try a broader role title or a different location. Search works without adding career URLs.</span></div>}
    {draft&&<section className="draft-panel"><div className="section-heading-row"><h2>AI workbench</h2><button className="icon-button" onClick={()=>setDraft("")} aria-label="Close draft"><X size={16}/></button></div><pre>{draft}</pre></section>}
    <p className="source-disclosure">Source terms and attribution apply. Remote feeds may be delayed or location-restricted. Listings are linked to their original provider or employer.</p>
   </div>}

   {view==="pipeline"&&<div className="view-stack">
    <div className="results-head"><div><span className="section-index">YOUR APPLICATION RECORD</span><h2>{apps.length} opportunities in your log</h2><p>Update each stage as you move from shortlist to response.</p></div><button className="button button-primary" onClick={()=>setView("search")}><Plus size={15}/> Add a role</button></div>
    <div className="stage-filters">{["all","saved","prepared","applied","interview","offer","rejected"].map(stage=><button key={stage} className={filter===stage?"active":""} onClick={()=>setFilter(stage)}>{stage==="all"?"Everything":statusLabel(stage as TrackedApplication["status"])} <span>{stage==="all"?apps.length:apps.filter(app=>app.status===stage).length}</span></button>)}</div>
    {apps.filter(app=>filter==="all"||app.status===filter).length?<div className="application-list">{apps.filter(app=>filter==="all"||app.status===filter).map(app=><article className="application-row" key={app.id}><div className="application-title"><strong>{app.job.title}</strong><span>{app.job.company} · {app.job.location}</span><small>Added {shortDate(app.createdAt)} · {app.job.source}</small></div><label className="stage-select"><span>STAGE</span><select value={app.status} onChange={event=>updateStatus(app.id,event.target.value as TrackedApplication["status"])}>{["saved","prepared","applied","interview","offer","rejected"].map(stage=><option key={stage} value={stage}>{statusLabel(stage as TrackedApplication["status"])}</option>)}</select></label><div className="application-actions"><button className="text-link" onClick={()=>openApplication(app.job,app.id)}>Open & prepare <ArrowUpRight size={13}/></button><button className="icon-button danger" onClick={()=>removeApplication(app.id)} aria-label={"Remove "+app.job.title}><Trash2 size={15}/></button></div></article>)}</div>:<div className="empty-copy"><BriefcaseBusiness size={22}/><p>Nothing in this stage yet.</p><span>Save a role from Find roles to start tracking the application.</span></div>}
    <section className="form-assistant"><div className="section-heading-row"><div><span className="section-index">LOCAL BROWSER COMPANION</span><h2>Application step assistant</h2><p>Open an employer form on your PC, inspect the current step, fill safe fields and repeat after moving to the next step.</p></div><span className={agentState==="online"?"connection-pill connected":"connection-pill"}>{agentState==="online"?"Connected":"Not connected"}</span></div>
     <div className="agent-actions"><button className="button button-outline" onClick={checkAgent}>Check connection</button><button className="button button-outline" onClick={inspectForm} disabled={formBusy}><Search size={14}/> Inspect current step</button><button className="button button-primary" onClick={fillForm} disabled={formBusy||agentState!=="online"}>{formBusy?<LoaderCircle size={14} className="spin"/>:<Check size={14}/>} Fill safe fields</button><button className="button button-outline" onClick={advanceForm} disabled={formBusy||agentState!=="online"}>Fill + next step <ArrowUpRight size={14}/></button><button className="button button-outline" onClick={submitApplication} disabled={formBusy||agentState!=="online"||!activeApplicationId||!formTitle}><Send size={14}/> Submit reviewed application</button></div>
     {formTitle&&<div className="form-inspection"><strong>{formTitle}</strong><span>{formFields.length} visible controls found</span>{formFields.map(field=><div className="form-field-line" key={field.id}><span>{field.label||"Unlabelled field"}</span><small>{field.sensitive?"Skipped for your review":field.suggestedKey==="unknown"?"Needs mapping":"Recognised: "+field.suggestedKey}</small></div>)}</div>}
     <p className="form-safety">Sensitive questions, free-response screening, passwords, eligibility declarations and CAPTCHA remain under your control. Final-click assistance is limited to supported ATS hosts, requires your confirmation, and proceeds only when one clear Submit control is detected.</p>
    </section>
    {draft&&<section className="draft-panel"><div className="section-heading-row"><h2>AI workbench</h2><button className="icon-button" onClick={()=>setDraft("")} aria-label="Close draft"><X size={16}/></button></div><pre>{draft}</pre></section>}
   </div>}

   {view==="workspace"&&<div className="view-stack workspace-grid">
    <section className="settings-section"><span className="section-index">01 / CANDIDATE PROFILE</span><h2>Facts first. Better applications follow.</h2><p>Use real details only. Your resume text is the source for fit reviews and generated documents.</p>
     <div className="profile-fields">
      <label><span>FULL NAME</span><input value={profile.fullName} onChange={event=>updateProfile("fullName",event.target.value)} placeholder="Your name"/></label>
      <label><span>EMAIL</span><input type="email" value={profile.email} onChange={event=>updateProfile("email",event.target.value)} placeholder="you@example.com"/></label>
      <label><span>PHONE</span><input value={profile.phone} onChange={event=>updateProfile("phone",event.target.value)} placeholder="+91…"/></label>
      <label><span>BASE LOCATION</span><input value={profile.location} onChange={event=>updateProfile("location",event.target.value)} placeholder="City, country"/></label>
      <label className="wide"><span>HEADLINE</span><input value={profile.headline} onChange={event=>updateProfile("headline",event.target.value)} placeholder="B.Tech AI/ML student, Python developer…"/></label>
      <label className="wide"><span>SKILLS</span><textarea value={profile.skills} onChange={event=>updateProfile("skills",event.target.value)} placeholder="Python, PyTorch, SQL…"/></label>
      <label className="wide"><span>EXPERIENCE & PROJECTS</span><textarea value={profile.experience} onChange={event=>updateProfile("experience",event.target.value)} placeholder="Verified internships, projects and outcomes…"/></label>
      <label className="wide"><span>EDUCATION</span><textarea value={profile.education} onChange={event=>updateProfile("education",event.target.value)} placeholder="Degree, institution, graduation year…"/></label>
      <label className="wide"><span>PUBLIC LINKS</span><input value={profile.links} onChange={event=>updateProfile("links",event.target.value)} placeholder="LinkedIn, GitHub, portfolio"/></label>
      <label className="wide"><span>RESUME TEXT</span><textarea className="resume-input" value={profile.resumeText} onChange={event=>updateProfile("resumeText",event.target.value)} placeholder="Paste your current resume text here. Do not include passwords or sensitive identity numbers."/></label>
      <label><span>TARGET ROLES</span><input value={profile.targetRoles} onChange={event=>updateProfile("targetRoles",event.target.value)}/></label>
      <label><span>PREFERRED LOCATIONS</span><input value={profile.preferredLocations} onChange={event=>updateProfile("preferredLocations",event.target.value)}/></label>
     </div>
    </section>
    <section className="settings-section"><span className="section-index">02 / WRITING MODEL</span><h2>Choose where AI runs.</h2><p>Use a provider key for hosted inference, or run Ollama on your own computer.</p>
     <div className="profile-fields">
      <label><span>PROVIDER</span><select value={ai.provider} onChange={event=>setAI(current=>({...current,provider:event.target.value,model:event.target.value==="ollama"?"llama3.2":event.target.value==="gemini"?"gemini-2.5-flash":event.target.value==="groq"?"llama-3.3-70b-versatile":"openrouter/free"}))}><option value="openrouter">OpenRouter</option><option value="groq">Groq</option><option value="gemini">Gemini</option><option value="ollama">Ollama (local)</option></select></label>
      <label><span>MODEL ID</span><input value={ai.model} onChange={event=>setAI(current=>({...current,model:event.target.value}))}/></label><label><span>OUTPUT LANGUAGE</span><select value={outputLanguage} onChange={event=>setOutputLanguage(event.target.value)}><option value="English">English</option><option value="Tamil">Tamil</option><option value="Telugu">Telugu</option><option value="Hindi">Hindi</option></select></label>
      {ai.provider!=="ollama"&&<label className="wide"><span>API KEY (SESSION ONLY)</span><input type="password" autoComplete="off" value={ai.apiKey} onChange={event=>setAI(current=>({...current,apiKey:event.target.value}))} placeholder="Paste provider key"/></label>}
     </div>
     <div className="setting-note">Hosted model keys stay in this browser session and are sent with each request. Ollama prompts go to your local agent.</div>
    </section>
    <section className="settings-section"><span className="section-index">03 / REGIONAL JOB DATA</span><h2>Add more local listings.</h2><p>Connect the free Adzuna developer API for country-specific job ads, including India. This is optional; the five public feeds work without it.</p><div className="profile-fields"><label className="wide"><span>ADZUNA APP ID</span><input value={adzuna.appId} onChange={event=>setAdzuna(current=>({...current,appId:event.target.value}))} placeholder="Your Adzuna app ID"/></label><label className="wide"><span>ADZUNA APP KEY (SESSION ONLY)</span><input type="password" autoComplete="off" value={adzuna.appKey} onChange={event=>setAdzuna(current=>({...current,appKey:event.target.value}))} placeholder="Your Adzuna app key"/></label></div><p className="setting-note">Register at <a href="https://developer.adzuna.com/" target="_blank" rel="noreferrer">developer.adzuna.com</a>. Keys stay in this browser session and are sent to the AIapply server only for the search request. Adzuna's free tier is rate-limited and its terms permit personal job search. Results are cached for 15 minutes.</p></section>
    <section className="settings-section"><span className="section-index">04 / CLOUD ACCOUNT</span><h2>Your data, across devices.</h2><p>Connect Supabase to sign in by email and sync your profile, shortlist and application log with row-level user isolation.</p>
     <div className="profile-fields">
      <label className="wide"><span>SUPABASE PROJECT URL</span><input value={cloud.url} onChange={event=>setCloud(current=>({...current,url:event.target.value}))} placeholder="https://your-project.supabase.co"/></label>
      <label className="wide"><span>SUPABASE ANON / PUBLISHABLE KEY</span><input value={cloud.key} onChange={event=>setCloud(current=>({...current,key:event.target.value}))} placeholder="sb_publishable_… or anon key"/></label>
      <label className="wide"><span>EMAIL FOR MAGIC LINK</span><input type="email" value={email} onChange={event=>setEmail(event.target.value)} placeholder="you@example.com"/></label>
     </div>
     <div className="agent-actions"><button className="button button-primary" onClick={signIn} disabled={authBusy||!supabase}>{authBusy?<LoaderCircle size={14} className="spin"/>:<Cloud size={14}/>} Send sign-in link</button>{user&&<button className="button button-outline" onClick={signOut}><LogOut size={14}/> Sign out</button>}<span className="sync-state">{user?"Signed in as "+user.email+(lastSynced?" · Synced "+shortDate(lastSynced):""):"Local-only until connected"}</span></div>
     <p className="setting-note">Run supabase/schema.sql once in the Supabase SQL Editor. Use only the public anon/publishable key here. Never paste a service-role key.</p>
    </section>
    <section className="settings-section"><span className="section-index">05 / LOCAL BROWSER COMPANION</span><h2>Prepare applications on this computer.</h2><p>The companion opens employer pages in a persistent browser, inspects visible controls and fills recognisable profile fields step by step.</p>
     <div className="profile-fields"><label className="wide"><span>LOCAL AGENT URL</span><input value={agentUrl} onChange={event=>setAgentUrl(event.target.value)}/></label><label className="wide"><span>ACCESS TOKEN</span><input type="password" autoComplete="off" value={agentToken} onChange={event=>setAgentToken(event.target.value)}/></label></div>
     <div className="agent-actions"><button className="button button-outline" onClick={checkAgent}>Test local agent</button><span className={agentState==="online"?"connection-pill connected":"connection-pill"}>{agentState}</span></div>
     <p className="setting-note">Keep the companion running. Browser cookies and profile stay on this PC. Review each step and submit on the employer's site yourself.</p>
    </section>
    {draft&&<section className="draft-panel"><div className="section-heading-row"><h2>AI workbench</h2><button className="icon-button" onClick={()=>setDraft("")} aria-label="Close draft"><X size={16}/></button></div><pre>{draft}</pre></section>}
   </div>}

   <footer className="page-footer"><span>AIapply / 02</span><span>Original listings · Local browser assistance · You control submission</span><a href="https://github.com/dekubakuko2007-arch/AIapply" target="_blank" rel="noreferrer">Source code <ArrowUpRight size={12}/></a></footer>
  </main>
  {notice&&<div className="notice" role="status">{notice}</div>}
 </div>;
}