import { NextRequest,NextResponse } from "next/server";
export const runtime="nodejs";
export const maxDuration=30;
const PROVIDERS:Record<string,string>={openrouter:"https://openrouter.ai/api/v1/chat/completions",groq:"https://api.groq.com/openai/v1/chat/completions",gemini:"https://generativelanguage.googleapis.com/v1beta/openai/chat/completions"};
export async function POST(req:NextRequest){
  try{
    const {provider,apiKey,model,system,prompt}=await req.json(),url=PROVIDERS[String(provider)];
    if(!url)return NextResponse.json({error:"Choose OpenRouter, Groq or Gemini. Local Ollama is supported by running it on your PC; cloud functions cannot reach localhost."},{status:400});
    if(!apiKey||typeof apiKey!=="string"||apiKey.length>500)return NextResponse.json({error:"Enter your provider API key in Settings. The server does not persist it."},{status:400});
    if(!model||typeof model!=="string"||model.length>200||!prompt||typeof prompt!=="string"||prompt.length>30000)return NextResponse.json({error:"A model and prompt are required."},{status:400});
    const r=await fetch(url,{method:"POST",headers:{"Authorization":`Bearer ${apiKey}`,"Content-Type":"application/json",...(provider==="openrouter"?{"HTTP-Referer":"https://aiapply.vercel.app","X-Title":"AIapply"}:{})},body:JSON.stringify({model,messages:[{role:"system",content:String(system||"You are a careful career assistant. Never invent candidate qualifications.")},{role:"user",content:prompt}],temperature:.35}),signal:AbortSignal.timeout(25000),cache:"no-store"});
    const d=await r.json().catch(()=>({}));
    if(!r.ok)return NextResponse.json({error:d?.error?.message||`Provider returned HTTP ${r.status}`},{status:r.status});
    const content=d?.choices?.[0]?.message?.content;
    if(!content)return NextResponse.json({error:"The provider returned an empty response."},{status:502});
    return NextResponse.json({content});
  }catch(e){return NextResponse.json({error:e instanceof Error?e.message:"AI request failed."},{status:500});}
}