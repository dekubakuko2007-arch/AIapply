import { NextRequest, NextResponse } from "next/server";
import { fetchJobs, matchesQuery } from "@/lib/ats";
import type { Job } from "@/lib/types";
export const runtime = "nodejs";
export const maxDuration = 60;

type StipendFilter = { paidOnly: boolean; currency: string; minimum: number; maximum: number };
function stipendMonthly(salary: string, selectedCurrency: string): { minimum: number; maximum: number } | null {
 const raw=String(salary||"").trim(), upper=raw.toUpperCase();
 if(!raw)return null;
 const symbols:Record<string,string>={INR:"₹",USD:"$",GBP:"£",EUR:"€",CAD:"C$",AUD:"A$",SGD:"S$"};
 const currency=Object.keys(symbols).find(code=>upper.includes(code))||Object.keys(symbols).sort((a,b)=>symbols[b].length-symbols[a].length).find(code=>raw.includes(symbols[code]));
 if(!currency||currency!==selectedCurrency)return null;
 const scale=/\b(lakh|lac|lpa)\b/i.test(raw)?100000:/\d\s*k\b/i.test(raw)?1000:/\d\s*m\b/i.test(raw)?1000000:1;
 const numbers=[...raw.matchAll(/[0-9][0-9,]*(?:\.\d+)?/g)].map(m=>Number(m[0].replace(/,/g,""))*scale).filter(n=>Number.isFinite(n)&&n>0);
 if(!numbers.length)return null;
 let minimum=Math.min(...numbers),maximum=Math.max(...numbers);
 if(/\b(year|annual|annually|per annum|pa|lpa)\b/i.test(raw)){minimum/=12;maximum/=12;}
 else if(/\b(hour|hourly|per hour)\b/i.test(raw))return null;
 else if(!/\b(month|monthly|per month|pm|mo)\b|\/mo\b/i.test(raw))return null;
 return {minimum,maximum};
}
function isInternship(job: Job): boolean {
 return /\b(intern|internship|trainee)\b/i.test(job.title) || /\b(intern|internship)\b/i.test(job.employmentType);
}
function matchesStipend(job: Job, filter: StipendFilter): boolean {
 if(!isInternship(job))return false;
 if(!filter.paidOnly)return true;
 const stipend=stipendMonthly(job.salary||"",filter.currency);
 if(!stipend)return false; // undisclosed or unconvertible compensation is not advertised as paid
 if(filter.minimum>0&&stipend.maximum<filter.minimum)return false;
 if(filter.maximum>0&&stipend.minimum>filter.maximum)return false;
 return true;
}

type FeedCacheEntry = { expiresAt: number; value: any };
const feedCache = new Map<string, FeedCacheEntry>();
const feedRequests = new Map<string, Promise<any>>();
async function getPayload(url:string, ttl:number, mode:"json"|"text"="json"):Promise<any>{
 const now=Date.now(),cached=feedCache.get(url);
 if(cached&&cached.expiresAt>now)return cached.value;
 const pending=feedRequests.get(url);
 if(pending)return pending;
 const request=(async()=>{
  const response=await fetch(url,{
   headers:{"User-Agent":"AIapply/2.0 (+https://github.com/dekubakuko2007-arch/AIapply)",Accept:mode==="json"?"application/json":"application/rss+xml, application/xml, text/xml"}
   ,cache:"no-store",signal:AbortSignal.timeout(15000)
  });
  if(!response.ok)throw new Error("HTTP "+response.status);
  const value=mode==="json"?await response.json():await response.text();
  feedCache.set(url,{value,expiresAt:Date.now()+Math.max(30,Math.min(86400,ttl))*1000});
  if(feedCache.size>220){const oldest=feedCache.keys().next().value;if(oldest)feedCache.delete(oldest);}
  return value;
 })();
 feedRequests.set(url,request);
 try{return await request;}finally{feedRequests.delete(url);}
}
function xmlText(value:string):string{return value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,"$1").replace(/<[^>]*>/g," ").replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&#x27;/g,"'").replace(/\s+/g," ").trim();}
function parseRss(xml:string):any[]{
 return [...xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)].map((match,index)=>{
  const block=match[1],field=(name:string)=>((block.match(new RegExp("<"+name+"(?:\\s[^>]*)?>([\\s\\S]*?)<\/"+name+">","i"))||[])[1]||"");
  const rawTitle=xmlText(field("title")),split=rawTitle.match(/^(.+?)\s*:\s*(.+)$/);
  return{id:field("guid")||field("link")||index,title:split?.[2]||rawTitle,company:split?.[1]||"We Work Remotely employer",url:xmlText(field("link")),apply_url:xmlText(field("link")),description:xmlText(field("description")),location:xmlText(field("region")||field("location")),pubDate:xmlText(field("pubDate")),tags:[xmlText(field("category"))].filter(Boolean),remote:true};
 }).filter(row=>row.title&&row.url);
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
 const title=clean(row.title||row.jobTitle||row.name||row.position);
 const company=clean(row.companyName||row.company?.display_name||row.company?.name||row.company||row.company_name||row.employer);
 const locationValue=row.location?.display_name||row.location?.name||row.location||row.jobGeo;
 const listing=clean(row.url||row.jobUrl||row.job_url||row.link||row.redirect_url||row.guidUrl||row.applicationLink||row.apply_url||row.applyUrl);
 const apply=clean(row.redirect_url||row.applicationLink||row.apply_url||row.applyUrl||row.application_url||row.jobUrl||row.url||row.link);
 if(!title||!listing||!apply)return null;
 if(row.expiryDate&&date(row.expiryDate)&&new Date(date(row.expiryDate) as string).getTime()<Date.now())return null;
 const restrictions=Array.isArray(row.locationRestrictions)?row.locationRestrictions:null;
 const location=clean(locationValue||row.locationText||restrictions?.join?.(", ")||row.candidate_required_location||row.geo||row.city)||(restrictions&&restrictions.length===0?"Worldwide":"");
 const workplace=clean(row.workplaceType||row.workplace_type||((source==="RemoteOK"||source==="Jobicy"||source==="WorkingNomads"||source==="WeWorkRemotely"||row.remote||row.isRemote||(restrictions&&restrictions.length===0)||/remote|worldwide/i.test(location))?"Remote":""));
 const description=clean(row.description||row.jobDescription||row.descriptionPlain||row.descriptionHtml||row.summary||row.excerpt||row.jobExcerpt);
 const tags=Array.isArray(row.categories)?row.categories.map(clean).filter(Boolean):Array.isArray(row.tags)?row.tags.map(clean).filter(Boolean):Array.isArray(row.jobIndustry)?row.jobIndustry.map(clean).filter(Boolean):typeof row.tags==="string"?row.tags.split(/[,|]/).map(clean).filter(Boolean):row.category?.label?[clean(row.category.label)]:row.category_name?[clean(row.category_name)]:[];
 const salary=clean(row.salary||row.salaryRange||row.salary_range||row.compensation||((row.salaryMin||row.salaryMax)?[clean(row.salaryCurrency||"USD"),row.salaryMin,row.salaryMax,clean(row.salaryPeriod)].filter(Boolean).join(" "):""))||(row.minSalary?[clean(row.currency||"USD"),String(row.minSalary),row.maxSalary?String(row.maxSalary):"",clean(row.salaryPeriod||"annual")].filter(Boolean).join(" "):row.salary_min?[clean(row.salary_currency||"USD"),String(row.salary_min),row.salary_max?String(row.salary_max):""].filter(Boolean).join(" "):"");
 return {
  id:source.toLowerCase()+":"+(clean(row.guid||row.id||row.slug||row.jobSlug)||index),source,title,
  company:company||"Company not listed",location:location||(workplace?"Remote":"Location not specified"),
  workplace,employmentType:clean(row.employmentType||row.employment_type||row.job_type||row.type||row.contract_time||row.contract_type)||(Array.isArray(row.jobType)?row.jobType.map(clean).filter(Boolean).join(", "):clean(row.jobType)),
  description:description.slice(0,9000),url:listing,applyUrl:apply,
  postedAt:date(row.pubDate||row.pub_date||row.publishedAt||row.published_at||row.date||row.createdAt||row.created_at||row.created),
  salary,seniority:clean(row.seniority||row.experienceLevel||row.experience_level||row.jobLevel),
  sourceUrl:source==="Himalayas"?(clean(row.url)||"https://himalayas.app"):source==="Adzuna"?"https://www.adzuna.com":listing,
  remote:source==="RemoteOK"||source==="Jobicy"||source==="WorkingNomads"||source==="WeWorkRemotely"||/remote|worldwide/i.test(workplace+" "+location+" "+description.slice(0,300)),tags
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
 const requests:{source:string;url:string;ttl:number;mode?:"json"|"text"}[]=[
  ...Array.from({length:5},(_,index)=>({source:"Himalayas",url:"https://himalayas.app/jobs/api/search?q="+q+"&"+(country?"country="+country+"&":"")+(worldwide?"worldwide=true&":"")+(seniorityParam?"seniority="+encodeURIComponent(seniorityParam)+"&":"")+(employmentParam?"employment_type="+encodeURIComponent(employmentParam)+"&":"")+"sort=recent&page="+(index+1),ttl:86400})),
  {source:"Remotive",url:"https://remotive.com/api/remote-jobs?search="+q+"&limit=50",ttl:21600},
  {source:"Jobicy",url:"https://jobicy.com/api/v2/remote-jobs?count=200"+(country?"&geo="+country:""),ttl:3600},
  {source:"Arbeitnow",url:"https://www.arbeitnow.com/api/job-board-api?page=1",ttl:300},
  {source:"Arbeitnow",url:"https://www.arbeitnow.com/api/job-board-api?page=2",ttl:300},
  {source:"Arbeitnow",url:"https://www.arbeitnow.com/api/job-board-api?page=3",ttl:300},
  {source:"Arbeitnow",url:"https://www.arbeitnow.com/api/job-board-api?page=4",ttl:300},
  {source:"Arbeitnow",url:"https://www.arbeitnow.com/api/job-board-api?page=5",ttl:300},
  {source:"RemoteOK",url:"https://remoteok.com/api",ttl:300},
  {source:"WorkingNomads",url:"https://www.workingnomads.com/api/exposed_jobs/",ttl:900},
  {source:"WeWorkRemotely",url:"https://weworkremotely.com/remote-jobs.rss",ttl:900,mode:"text"}
 ];
 if(adzuna.appId&&adzuna.appKey&&country){
  const params=new URLSearchParams({app_id:adzuna.appId,app_key:adzuna.appKey,results_per_page:"50",what:query,"content-type":"application/json",sort_by:"date"});
  const city=location.replace(new RegExp(countryKey||"","ig"),"").replace(/remote|worldwide|anywhere/ig,"").replace(/[,]/g," ").trim();
  if(city)params.set("where",city);
  requests.push({source:"Adzuna",url:"https://api.adzuna.com/v1/api/jobs/"+country.toLowerCase()+"/search/1?"+params.toString(),ttl:60});
 }
 return Promise.allSettled(requests.map(async request=>{
  let data:any;
  try{data=await getPayload(request.url,request.ttl,request.mode||"json");}
  catch(error){
   if(request.source!=="Jobicy")throw error;
   // Jobicy occasionally rejects geo/count combinations; retry its unfiltered documented feed.
   data=await getPayload("https://jobicy.com/api/v2/remote-jobs?count=50",3600,"json");
  }
  const rows=request.mode==="text"?parseRss(String(data)):Array.isArray(data)?data:data.jobs||data.data||data.results||data.jobListings||[];
  return {source:request.source,jobs:rows.map((row:any,index:number)=>normalize(request.source,row,index)).filter(Boolean) as Job[]};
 }));
}
export async function POST(request:NextRequest){
 try{
  const body=await request.json(),query=String(body.query||"").slice(0,180),location=String(body.location||"").slice(0,120);
  const seniority=String(body.seniority||"intern").toLowerCase(),employment=String(body.employmentType||"intern").toLowerCase(),remoteOnly=Boolean(body.remoteOnly);
  const stipendFilter:StipendFilter={paidOnly:body.paidOnly!==false,currency:String(body.stipendCurrency||"INR").toUpperCase(),minimum:Math.max(0,Number(body.minimumStipend)||0),maximum:Math.max(0,Number(body.maximumStipend)||0)};
  const sources=Array.isArray(body.sources)?body.sources.slice(0,5):[];
  const adzuna={appId:String(body.adzuna?.appId||"").slice(0,200),appKey:String(body.adzuna?.appKey||"").slice(0,300)};
  const results=await globalFeeds(query,location,seniority,employment,adzuna),jobs:Job[]=[],errors:{source:string;error:string}[]=[];
  const adzunaEnabled=Boolean(adzuna.appId&&adzuna.appKey&&/india|united states|usa|united kingdom|uk|canada|australia|germany|singapore|france|new zealand|south africa|brazil|mexico|italy|spain|poland|netherlands/i.test(location));
  const names=["Himalayas · page 1","Himalayas · page 2","Himalayas · page 3","Himalayas · page 4","Himalayas · page 5","Remotive","Jobicy","Arbeitnow · page 1","Arbeitnow · page 2","Arbeitnow · page 3","Arbeitnow · page 4","Arbeitnow · page 5","RemoteOK","Working Nomads","We Work Remotely",...(adzunaEnabled?["Adzuna"]:[])];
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
  let rejectedForPay=0,rejectedForInternship=0;
  for(const job of jobs){
   if(!matchesQuery(job,query,location))continue;
   if(remoteOnly&&!job.remote&&!/remote/i.test(job.workplace+" "+job.location))continue;
   if(seniority!=="any"&&seniority&&!(job.seniority+" "+job.title+" "+job.description).toLowerCase().includes(seniority))continue;
   if(employment!=="any"&&employment&&!(job.employmentType+" "+job.title).toLowerCase().includes(employment))continue;
   if(!isInternship(job)){rejectedForInternship++;continue;}
   if(!matchesStipend(job,stipendFilter)){rejectedForPay++;continue;}
   const key=job.url.toLowerCase().replace(/\/$/,"");if(!unique.has(key))unique.set(key,job);
  }
  const sorted=[...unique.values()].sort((a,b)=>{
   const score=(j:Job)=>(query&&query.toLowerCase().split(/\s+/).some(t=>(j.title+" "+j.description).toLowerCase().includes(t))?2:0)+(j.remote?1:0)+(j.salary?1:0)+(j.postedAt?1:0);
   return score(b)-score(a)||(new Date(b.postedAt||0).getTime()-new Date(a.postedAt||0).getTime());
  });
  return NextResponse.json({jobs:sorted.slice(0,Math.max(10,Math.min(100,Number(body.limit)||100))),total:sorted.length,eligibleTotal:sorted.length,rejectedForPay,rejectedForInternship,sourcesChecked:names.length+sources.length,sourceCounts:Object.fromEntries([...new Set(sorted.map(job=>job.source))].map(source=>[source,sorted.filter(job=>job.source===source).length])),rawSourceCounts:Object.fromEntries([...new Set(jobs.map(job=>job.source))].map(source=>[source,jobs.filter(job=>job.source===source).length])),errors,refreshedAt:new Date().toISOString()});
 }catch(error){return NextResponse.json({error:error instanceof Error?error.message:"Job search failed"},{status:500});}
}