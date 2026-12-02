import type { Job } from "./types";
type Source = { host: string; slug: string; ats: string };
function safeUrl(value: string): URL {
  const u = new URL(value.trim());
  if (u.protocol !== "https:") throw new Error("Only HTTPS career pages are supported.");
  const host = u.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".local") || /^\d{1,3}(\.\d{1,3}){3}$/.test(host)) throw new Error("Private and local addresses are not allowed.");
  return u;
}
export function detectSource(input: string): Source {
  const u=safeUrl(input), host=u.hostname.toLowerCase(), p=u.pathname.split("/").filter(Boolean);
  if (host==="boards.greenhouse.io" || host==="job-boards.greenhouse.io") return {host,slug:p[0]||"",ats:"Greenhouse"};
  if (host==="jobs.lever.co" || host==="jobs.eu.lever.co") return {host,slug:p[0]||"",ats:"Lever"};
  if (host==="jobs.ashbyhq.com") return {host,slug:p[0]||"",ats:"Ashby"};
  if (host==="apply.workable.com") return {host,slug:p[0]||"",ats:"Workable"};
  if (host==="jobs.smartrecruiters.com" || host==="careers.smartrecruiters.com") return {host,slug:p[0]||"",ats:"SmartRecruiters"};
  if (host.endsWith(".recruitee.com")) return {host,slug:host.split(".")[0],ats:"Recruitee"};
  if (host.endsWith(".myworkdayjobs.com")) {
    const site=p.find(x=>!/^([a-z]{2}-[A-Z]{2})$/.test(x))||p[0];
    return {host,slug:host.split(".")[0]+"|"+(site||""),ats:"Workday"};
  }
  throw new Error("Unsupported ATS URL. Supported: Greenhouse, Lever, Ashby, Workable, SmartRecruiters, Recruitee and Workday.");
}
function cleanHtml(v=""):string { return v.replace(/<script[\s\S]*?<\/script>/gi," ").replace(/<style[\s\S]*?<\/style>/gi," ").replace(/<[^>]+>/g," ").replace(/&nbsp;/g," ").replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&#39;/g,"'").replace(/&quot;/g,'"').replace(/\s+/g," ").trim(); }
async function getJson(url:string,init?:RequestInit):Promise<any> {
  const r=await fetch(url,{...init,headers:{"User-Agent":"AIapply/1.0 (+https://github.com/dekubakuko2007-arch/AIapply)",...(init?.headers||{})},signal:AbortSignal.timeout(12000),cache:"no-store"});
  if(!r.ok) throw new Error("Source returned HTTP "+r.status);
  return r.json();
}
export async function fetchJobs(input:string):Promise<{jobs:Job[];source:string}> {
  const s=detectSource(input); if(!s.slug || s.slug.includes("|") && s.slug.endsWith("|")) throw new Error("Career board slug is missing.");
  let rows:any[]=[];
  if(s.ats==="Greenhouse"){
    const d=await getJson(`https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(s.slug)}/jobs?content=true`);
    rows=(d.jobs||[]).map((j:any)=>({id:j.id,title:j.title,company:s.slug,location:j.location?.name,description:cleanHtml(j.content),url:j.absolute_url,applyUrl:j.absolute_url,postedAt:j.updated_at}));
  } else if(s.ats==="Lever"){
    const base=s.host==="jobs.eu.lever.co"?"https://api.eu.lever.co":"https://api.lever.co";
    const d=await getJson(`${base}/v0/postings/${encodeURIComponent(s.slug)}?mode=json`);
    rows=(Array.isArray(d)?d:[]).map((j:any)=>({id:j.id,title:j.text,company:s.slug,location:j.categories?.location||(j.categories?.allLocations||[]).join(", "),workplace:j.workplaceType,employmentType:j.categories?.commitment,description:j.descriptionPlain||cleanHtml(j.description),url:j.hostedUrl,applyUrl:j.applyUrl||j.hostedUrl,postedAt:j.createdAt?new Date(j.createdAt).toISOString():undefined,salary:j.salaryRange?.currency?`${j.salaryRange.currency} ${j.salaryRange.min}–${j.salaryRange.max}`:undefined}));
  } else if(s.ats==="Ashby"){
    const d=await getJson(`https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(s.slug)}?includeCompensation=true`);
    rows=(d.jobs||[]).filter((j:any)=>j.isListed!==false).map((j:any)=>({id:j.id,title:j.title,company:s.slug,location:j.location,workplace:j.workplaceType||(j.isRemote?"Remote":""),employmentType:j.employmentType,description:j.descriptionPlain||cleanHtml(j.descriptionHtml),url:j.jobUrl,applyUrl:j.applyUrl||j.jobUrl,postedAt:j.publishedAt,salary:j.compensation?.scrapeableCompensation}));
  } else if(s.ats==="Workable"){
    const d=await getJson(`https://apply.workable.com/api/v1/widget/accounts/${encodeURIComponent(s.slug)}?details=true`);
    rows=(d.jobs||[]).map((j:any)=>({id:j.shortcode,title:j.title,company:d.name||s.slug,location:[j.city,j.state,j.country].filter(Boolean).join(", "),workplace:j.telecommuting?"Remote":"",employmentType:j.employment_type,description:cleanHtml(j.description),url:j.url,applyUrl:j.application_url||j.url,postedAt:j.published_on}));
  } else if(s.ats==="SmartRecruiters"){
    const d=await getJson(`https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(s.slug)}/postings?limit=100&offset=0`);
    rows=(d.content||[]).map((j:any)=>({id:j.id,title:j.name,company:j.company?.name||s.slug,location:j.location?.fullLocation||[j.location?.city,j.location?.country].filter(Boolean).join(", "),workplace:j.location?.remote?"Remote":"",employmentType:j.typeOfEmployment?.label,description:"",url:`https://jobs.smartrecruiters.com/${s.slug}/${j.id}`,applyUrl:`https://jobs.smartrecruiters.com/${s.slug}/${j.id}`,postedAt:j.releasedDate}));
  } else if(s.ats==="Recruitee"){
    const d=await getJson(`https://${s.slug}.recruitee.com/api/offers/`);
    rows=(d.offers||[]).map((j:any)=>({id:j.id,title:j.title,company:j.company?.name||s.slug,location:[j.city,j.country].filter(Boolean).join(", "),workplace:j.remote?"Remote":"",employmentType:j.employment_type_code,description:cleanHtml(j.description||j.requirements),url:j.careers_url,applyUrl:j.careers_apply_url||j.careers_url,postedAt:j.published_at,salary:j.salary?`${j.salary.currency||""} ${j.salary.min||""}–${j.salary.max||""}`:undefined}));
  } else if(s.ats==="Workday"){
    const [tenant,site]=s.slug.split("|"),base=`https://${tenant}.myworkdayjobs.com`;
    const d=await getJson(`${base}/wday/cxs/${tenant}/${encodeURIComponent(site)}/jobs`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({limit:20,offset:0,searchText:"",appliedFacets:{}})});
    rows=(d.jobPostings||[]).map((j:any)=>({id:j.externalPath,title:j.title,company:tenant,location:j.locationsText,description:cleanHtml((j.bulletFields||[]).join(" ")),url:base+j.externalPath,applyUrl:base+j.externalPath,postedAt:j.postedOn}));
  }
  const jobs:Job[]=rows.filter((j:any)=>j.title&&(j.url||j.applyUrl)).map((j:any)=>({id:s.ats.toLowerCase()+":"+String(j.id),source:s.ats,title:String(j.title),company:String(j.company||s.slug),location:String(j.location||"Location not specified"),workplace:String(j.workplace||""),employmentType:String(j.employmentType||""),description:String(j.description||""),url:String(j.url||j.applyUrl),applyUrl:String(j.applyUrl||j.url),postedAt:j.postedAt?String(j.postedAt):undefined,salary:j.salary?String(j.salary):undefined}));
  return {jobs,source:s.ats+" · "+s.slug};
}
export function matchesQuery(job:Job,query:string,location:string):boolean {
  const q=query.toLowerCase().trim(),l=location.toLowerCase().trim(),hay=[job.title,job.company,job.description,job.employmentType].join(" ").toLowerCase();
  return (!q||q.split(/\s+/).some(t=>hay.includes(t)))&&(!l||l.split(/[,\s]+/).filter(Boolean).some(t=>(job.location+" "+job.workplace).toLowerCase().includes(t)));
}