import { NextRequest,NextResponse } from "next/server";
import { fetchJobs,matchesQuery } from "@/lib/ats";
export const runtime="nodejs";
export const maxDuration=30;
export async function POST(req:NextRequest){
  try{
    const body=await req.json(),urls=Array.isArray(body.sources)?body.sources.slice(0,12):[];
    if(!urls.length)return NextResponse.json({error:"Add at least one company careers URL from a supported ATS."},{status:400});
    const results=await Promise.allSettled(urls.map((url:unknown)=>Promise.resolve().then(()=>{if(typeof url!=="string"||url.length>500)throw new Error("Invalid source URL.");return fetchJobs(url);})));
    const jobs=results.flatMap(r=>r.status==="fulfilled"?r.value.jobs:[]);
    const errors=results.flatMap((r,i)=>r.status==="rejected"?[{source:String(urls[i]),error:r.reason instanceof Error?r.reason.message:"Source unavailable"}]:[]);
    const filtered=jobs.filter(j=>matchesQuery(j,String(body.query||""),String(body.location||"")));
    const unique=Array.from(new Map(filtered.map(j=>[j.id,j])).values());
    return NextResponse.json({jobs:unique,totalFound:jobs.length,sourcesChecked:urls.length,errors});
  }catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Search failed."},{status:500});}
}