import { NextRequest, NextResponse } from "next/server";
import { fetchJobs, matchesQuery } from "@/lib/ats";
import type { Job } from "@/lib/types";
export const runtime = "nodejs";
export const maxDuration = 60;

type FeedCacheEntry = { expiresAt: number; value: any };
const feedCache = new Map<string, FeedCacheEntry>();
const feedRequests = new Map<string, Promise<any>>();
async function getJson(url:string, ttl:number):Promise<any>{
 const now=Date.now(),cached=feedCache.get(url);
 if(cached&&cached.expiresAt>now)return cached.value;
 const pending=feedRequests.get(url);
 if(pending)return pending;
 const request=(async()=>{
  const response=await fetch(url,{
   headers:{"User-Agent":"AIapply/2.0 (+https://github.com/dekubakuko2007-arch/AIapply)",Accept:"application/json"},
   cache:"no-store",signal:AbortSignal.timeout(12000)
  });
  if(!response.ok)throw new Error("HTTP "+response.status);
  const value=await response.json();
  feedCache.set(url,{value,expiresAt:Date.now()+Math.max(15,Math.min(300,ttl))*1000});
  if(feedCache.size>160){const oldest=feedCache.keys().next().value;if(oldest)feedCache.delete(oldest);}
  return value;
 })();
 feedRequests.set(url,request);
 try{return await request;}finally{feedRequests.delete(url);}
}
function clean(value:unknown):string{
 return typeof value==="string"?value.replace(/<[^>]*>/g," ").replace(/&nbsp;/g," ").replace(/&amp;/g,"&").replace(/\s+/g," ").trim():"";
}
function date(value:unknown):string|undefined{
 if(!value)return undefined;
 const raw=String(value);
 const numeric=typeof value==="number"||(raw.length>=10&&raw.length<=13&&/^[0-9]+$/.test(raw));
 const number=Number(value);
 const d=new Date(numeric?(String(value).length<=10?number*1000:number):String(value));
 return Number.isNaN(d.getTime())?undefined:d.toISOString();
}
function normalize(source:string,row:any,index:number):Job|null{
 const title=clean(row.title||row.name||row.position);
 const company=clean(row.companyName||row.company?.display_name||row.company?.name||row.company||row.company_name||row.employer);
 const locationValue=row.location?.display_name||row.location?.name||row.location;
 const listing=clean(row.url||row.jobUrl||row.job_url||row.link||row.redirect_url||row.guidUrl||row.applicationLink||row.apply_url||row.applyUrl);
 const apply=clean(row.redirect_url||row.applicationLink||row.apply_url||row.applyUrl||row.application_url||row.jobUrl||row.url||row.link);
 if(!title||!listing||!apply)return null;
 if(row.expiryDate&&date(row.expiryDate)&&new Date(date(row.expiryDate) as string).getTime()<Date.now())return null;
 const restrictions=Array.isArray(row.locationRestrictions)?row.locationRestrictions:null;
 const location=clean(locationValue||row.locationText||restrictions?.join?.(", ")||row.candidate_required_location||row.geo||row.city)||(restrictions&&restrictions.length===0?"Worldwide":"");
 const workplace=clean(row.workplaceType||row.workplace_type||((source==="RemoteOK"||row.remote||row.isRemote||(restrictions&&restrictions.length===0)||/remote|worldwide/i.test(location))?"Remote":""));
 const description=clean(row.description||row.descriptionPlain||row.descriptionHtml||row.summary||row.excerpt);
 const tags=Array.isArray(row.categories)?row.categories.map(clean).filter(Boolean):Array.isArray(row.tags)?row.tags.map(clean).filter(Boolean):row.category?.label?[clean(row.category.label)]:[];
 const salary=clean(row.salary||row.salaryRange||row.salary_range||row.compensation)||(row.minSalary?[clean(row.currency||"USD"),String(row.minSalary),row.maxSalary?String(row.maxSalary):"",clean(row.salaryPeriod||"annual")].filter(Boolean).join(" "):row.salary_min?[clean(row.salary_currency||"USD"),String(row.salary_min),row.salary_max?String(row.salary_max):""].filter(Boolean).join(" "):"");
 return {
  id:source.toLowerCase()+":"+(clean(row.guid||row.id||row.slug)||index),source,title,
  company:company||"Company not listed",location:location||(workplace?"Remote":"Location not specified"),
  workplace,employmentType:clean(row.employmentType||row.employment_type||row.job_type||row.type||row.contract_time||row.contract_type),
  description:description.slice(0,9000),url:listing,applyUrl:apply,
  postedAt:date(row.pubDate||row.publishedAt||row.published_at||row.date||row.createdAt||row.created_at||row.created),
  salary,seniority:clean(row.seniority||row.experienceLevel||row.experience_level),
  sourceUrl:source==="Himalayas"?(clean(row.url)||"https://himalayas.app"):source==="Adzuna"?"https://www.adzuna.com":listing,
  remote:source==="RemoteOK"||/remote|worldwide/i.test(workplace+" "+location+" "+description.slice(0,300)),tags
 };
}
async function globalFeeds(query:string,location:string,level:string,employment:string,adzuna:{appId:string;appKey:string}){
 const q=encodeURIComponent(query.trim());
 const map:Record<string,string>={india:"IN","united states":"US",usa:"US","united kingdom":"GB",uk:"GB",canada:"CA",australia:"AU",germany:"DE",singapore:"SG",france:"FR","new zealand":"NZ","south africa":"ZA",brazil:"BR",mexico:"MX",italy:"IT",spain:"ES",poland:"PL","netherlands":"NL"};
 const countryKey=Object.keys(map).find(key=>location.toLowerCase().includes(key));
 const country=countryKey?map[countryKey]:undefined;
 const worldwide=/remote|worldwide|anywhere/i.test(location);
 const seniorityParam=level==="entry-level"?"Entry-level":level==="mid-level"?"Mid-level":"";
 const employmentParam=employment==="intern"||level==="intern"?"Intern":employment==="full time"?"Full Time":employment==="part time"?"Part Time":employment==="contract"?"Contractor":"";
 const requests:{source:string;url:string;ttl:number}[]=[
  {source:"Himalayas",url:"https://himalayas.app/jobs/api/search?q="+q+"&"+(country?"country="+country+"&":"")+(worldwide?"worldwide=true&":"")+(seniorityParam?"seniority="+encodeURIComponent(seniorityParam)+"&":"")+(employmentParam?"employment_type="+encodeURIComponent(employmentParam)+"&":"")+"sort=recent&page=1",ttl:60},
  {source:"Remotive",url:"https://remotive.com/api/remote-jobs?search="+q+"&limit=50",ttl:60},
  {source:"Jobicy",url:"https://jobicy.com/api/v2/remote-jobs?count=50"+(q?"&tag="+q:"")+(country?"&geo="+country:""),ttl:60},
  {source:"Arbeitnow",url:"https://www.arbeitnow.com/api/job-board-api?page=1",ttl:60},
  {source:"RemoteOK",url:"https://remoteok.com/api",ttl:60}
 ];
 if(adzuna.appId&&adzuna.appKey&&country){
  const params=new URLSearchParams({app_id:adzuna.appId,app_key:adzuna.appKey,results_per_page:"50",what:query,"content-type":"application/json",sort_by:"date"});
  const city=location.replace(new RegExp(countryKey||"","ig"),"").replace(/remote|worldwide|anywhere/ig,"").replace(/[,]/g," ").trim();
  if(city)params.set("where",city);
  requests.push({source:"Adzuna",url:"https://api.adzuna.com/v1/api/jobs/"+country.toLowerCase()+"/search/1?"+params.toString(),ttl:60});
 }
 return Promise.allSettled(requests.map(async request=>{
  const data=await getJson(request.url,request.ttl);
  const rows=Array.isArray(data)?data:data.jobs||data.data||data.results||data.jobListings||[];
  return {source:request.source,jobs:rows.map((row:any,index:number)=>normalize(request.source,row,index)).filter(Boolean) as Job[]};
 }));
}
export async function POST(request:NextRequest){
 try{
  const body=await request.json(),query=String(body.query||"").slice(0,180),location=String(body.location||"").slice(0,120);
  const seniority=String(body.seniority||"").toLowerCase(),employment=String(body.employmentType||"").toLowerCase(),remoteOnly=Boolean(body.remoteOnly);
  const sources=Array.isArray(body.sources)?body.sources.slice(0,5):[];
  const adzuna={appId:String(body.adzuna?.appId||"").slice(0,200),appKey:String(body.adzuna?.appKey||"").slice(0,300)};
  const results=await globalFeeds(query,location,seniority,employment,adzuna),jobs:Job[]=[],errors:{source:string;error:string}[]=[];
  const adzunaEnabled=Boolean(adzuna.appId&&adzuna.appKey&&/india|united states|usa|united kingdom|uk|canada|australia|germany|singapore|france|new zealand|south africa|brazil|mexico|italy|spain|poland|netherlands/i.test(location));
  const names=["Himalayas","Remotive","Jobicy","Arbeitnow","RemoteOK",...(adzunaEnabled?["Adzuna"]:[])];
  results.forEach((result,index)=>{
   if(result.status==="fulfilled")jobs.push(...result.value.jobs);
   else errors.push({source:names[index],error:result.reason instanceof Error?result.reason.message:"Feed unavailable"});
  });
  if(sources.length){
   const ats=await Promise.allSettled(sources.map((source:unknown)=>{
    if(typeof source!=="string"||source.length>500)throw new Error("Invalid career board URL");
    return fetchJobs(source);
   }));
   ats.forEach((result,index)=>{
    if(result.status==="fulfilled")jobs.push(...result.value.jobs);
    else errors.push({source:String(sources[index]),error:result.reason instanceof Error?result.reason.message:"Career board unavailable"});
   });
  }
  const unique=new Map<string,Job>();
  for(const job of jobs){
   if(!matchesQuery(job,query,location))continue;
   if(remoteOnly&&!job.remote&&!/remote/i.test(job.workplace+" "+job.location))continue;
   if(seniority!=="any"&&seniority&&!(job.seniority+" "+job.title+" "+job.description).toLowerCase().includes(seniority))continue;
   if(employment!=="any"&&employment&&!(job.employmentType+" "+job.title).toLowerCase().includes(employment))continue;
   const key=job.url.toLowerCase().replace(/\/$/,"");if(!unique.has(key))unique.set(key,job);
  }
  const sorted=[...unique.values()].sort((a,b)=>{
   const score=(j:Job)=>(query&&query.toLowerCase().split(/\s+/).some(t=>(j.title+" "+j.description).toLowerCase().includes(t))?2:0)+(j.remote?1:0)+(j.salary?1:0)+(j.postedAt?1:0);
   return score(b)-score(a)||(new Date(b.postedAt||0).getTime()-new Date(a.postedAt||0).getTime());
  });
  return NextResponse.json({jobs:sorted.slice(0,Math.max(10,Math.min(100,Number(body.limit)||60))),total:sorted.length,sourcesChecked:5+sources.length+(adzunaEnabled?1:0),errors,refreshedAt:new Date().toISOString()});
 }catch(error){return NextResponse.json({error:error instanceof Error?error.message:"Job search failed"},{status:500});}
}