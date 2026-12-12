import { NextRequest,NextResponse } from "next/server";
import { isIP } from "node:net";
import { lookup } from "node:dns/promises";
export const runtime="nodejs";export const maxDuration=30;
const providers:Record<string,string>={openrouter:"https://openrouter.ai/api/v1/chat/completions",groq:"https://api.groq.com/openai/v1/chat/completions",gemini:"https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",openai:"https://api.openai.com/v1/chat/completions"};
function isPrivateAddress(address:string){
 const family=isIP(address);
 if(family===4){const [a,b]=address.split(".").map(Number);return a===0||a===10||a===127||a>=224||(a===169&&b===254)||(a===172&&b>=16&&b<=31)||(a===192&&b===168)||(a===100&&b>=64&&b<=127)||(a===198&&(b===18||b===19));}
 if(family===6){const value=address.toLowerCase();return value==="::"||value==="::1"||value.startsWith("fc")||value.startsWith("fd")||value.startsWith("fe80")||value.startsWith("ff");}
 return false;
}
async function validateCustomEndpoint(base:URL){
 if(base.protocol!=="https:"||base.username||base.password||base.search||base.hash)throw new Error("Custom model endpoints must use a clean HTTPS URL without embedded credentials, query strings or fragments.");
 const host=base.hostname.toLowerCase();
 if(host==="localhost"||host.endsWith(".localhost")||host.endsWith(".local")||host.endsWith(".internal"))throw new Error("Private and local custom model endpoints are blocked. Use Local Ollama for on-device models.");
 if(isIP(host)){if(isPrivateAddress(host))throw new Error("Private network model endpoints are blocked.");return;}
 const addresses=await lookup(host,{all:true,verbatim:true}).catch(()=>[]);
 if(!addresses.length||addresses.some(item=>isPrivateAddress(item.address)))throw new Error("Custom model endpoint must resolve only to public IP addresses.");
}
export async function POST(request:NextRequest){
 try{
  const body=await request.json(),provider=String(body.provider||""),key=String(body.apiKey||""),model=String(body.model||""),prompt=String(body.prompt||"");
  let url=providers[provider];
  if(provider==="custom"){
   try{
    const base=new URL(String(body.baseUrl||""));
    await validateCustomEndpoint(base);
    const prefix="/" + base.pathname.split("/").filter(Boolean).join("/");
    base.pathname=prefix.endsWith("/chat/completions")?prefix:(prefix.endsWith("/v1")?prefix+"/chat/completions":prefix+"/v1/chat/completions");
    url=base.toString();
   }catch(error){return NextResponse.json({error:error instanceof Error?error.message:"Enter a valid OpenAI-compatible base URL."},{status:400});}
  }
  if(!url)return NextResponse.json({error:"Choose OpenRouter, Groq, Gemini, OpenAI, a custom OpenAI-compatible endpoint, or local Ollama."},{status:400});
  if(!key||key.length>500)return NextResponse.json({error:"Enter a valid provider API key."},{status:400});
  if(!model||model.length>200||!prompt||prompt.length>30000)return NextResponse.json({error:"A model and prompt are required."},{status:400});
  const response=await fetch(url,{method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json",...(provider==="openrouter"?{"HTTP-Referer":"https://aiapply-nine.vercel.app","X-Title":"AIapply"}:{})},body:JSON.stringify({model,messages:[{role:"system",content:String(body.system||"You are a careful career assistant. Never invent candidate qualifications.")},{role:"user",content:prompt}],temperature:.35}),signal:AbortSignal.timeout(25000),cache:"no-store"});
  const data=await response.json().catch(()=>({}));if(!response.ok)return NextResponse.json({error:data?.error?.message||"Provider returned HTTP "+response.status},{status:response.status});
  const content=data?.choices?.[0]?.message?.content;if(!content)return NextResponse.json({error:"The provider returned an empty response."},{status:502});
  return NextResponse.json({content});
 }catch(error){return NextResponse.json({error:error instanceof Error?error.message:"AI request failed."},{status:500});}
}