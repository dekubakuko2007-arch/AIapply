import http from "node:http";
import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
const PORT=Number(process.env.PORT||8787);
const ORIGIN=process.env.AIAPPLY_ORIGIN||"http://localhost:3000";
const TOKEN=process.env.AIAPPLY_AGENT_TOKEN||crypto.randomBytes(24).toString("hex");
const DATA_DIR=process.env.AIAPPLY_BROWSER_DIR||path.join(path.dirname(fileURLToPath(import.meta.url)),".aiapply-browser");
let context;
function send(res,status,body){res.writeHead(status,{"Content-Type":"application/json","Access-Control-Allow-Origin":ORIGIN,"Access-Control-Allow-Headers":"Content-Type, Authorization","Access-Control-Allow-Methods":"GET, POST, OPTIONS","Access-Control-Allow-Private-Network":"true","Vary":"Origin"});res.end(JSON.stringify(body))}
function auth(req){return req.headers.authorization==="Bearer "+TOKEN}
function body(req){return new Promise((resolve,reject)=>{let data="";req.on("data",c=>{data+=c;if(data.length>100000)reject(Error("Request too large"))});req.on("end",()=>{try{resolve(JSON.parse(data||"{}"))}catch{reject(Error("Invalid JSON"))}});req.on("error",reject)})}
function target(value){const u=new URL(String(value||""));if(u.protocol!=="https:")throw Error("Only HTTPS application pages can be opened.");if(["localhost","127.0.0.1","::1"].includes(u.hostname))throw Error("Local URLs are not allowed.");return u.toString()}
async function getBrowser(){if(!context)context=await chromium.launchPersistentContext(DATA_DIR,{headless:false,viewport:{width:1440,height:950}});return context}
async function fillKnownFields(page,profile={}){
 const first=String(profile.fullName||"").trim().split(/\s+/)[0]||"";
 const last=String(profile.fullName||"").trim().split(/\s+/).slice(1).join(" ");
 const links=String(profile.links||"");
 const fields=page.locator("input,textarea");
 let filled=0;
 for(let i=0;i<await fields.count();i++){
  const field=fields.nth(i);
  const meta=await field.evaluate(el=>({type:(el.getAttribute("type")||"text").toLowerCase(),name:el.getAttribute("name")||"",id:el.id||"",aria:el.getAttribute("aria-label")||"",placeholder:el.getAttribute("placeholder")||"",labels:el.labels?Array.from(el.labels).map(x=>x.innerText).join(" "):"",disabled:el.disabled,readOnly:el.readOnly,hidden:el.type==="hidden"}));
  if(meta.disabled||meta.readOnly||meta.hidden||["password","file","checkbox","radio","submit","button","reset","search"].includes(meta.type))continue;
  const key=[meta.name,meta.id,meta.aria,meta.placeholder,meta.labels].join(" ").toLowerCase();
  if(/gender|race|ethnicity|disabilit|veteran|sponsor|visa|work authori|citizenship|date of birth|birth date|criminal|consent|salary|compensation|resume|cover letter|why|describe|experience|years|age|pronoun|referral|password|website url/.test(key))continue;
  let value="";
  if(/first.?name|given.?name/.test(key))value=first;
  else if(/last.?name|family.?name|surname/.test(key))value=last;
  else if(/full.?name|^name$|candidate.?name/.test(key))value=String(profile.fullName||"");
  else if(/e.?mail/.test(key))value=String(profile.email||"");
  else if(/phone|mobile|telephone/.test(key))value=String(profile.phone||"");
  else if(/city|location|address/.test(key))value=String(profile.location||"");
  else if(/linkedin/.test(key))value=(links.match(/https?:\/\/[^\s,]*linkedin[^\s,]*/i)||[])[0]||"";
  else if(/github/.test(key))value=(links.match(/https?:\/\/[^\s,]*github[^\s,]*/i)||[])[0]||"";
  else if(/portfolio|personal.?site/.test(key))value=(links.match(/https?:\/\/[^\s,]+/i)||[])[0]||"";
  if(!value)continue;
  try{await field.fill(value,{timeout:1200});filled++}catch{}
 }
 return filled;
}
const server=http.createServer(async(req,res)=>{
 if(req.method==="OPTIONS")return send(res,204,{});
 if(!auth(req))return send(res,401,{error:"Unauthorized local agent token."});
 try{
  if(req.method==="GET"&&req.url==="/health")return send(res,200,{status:"ok",agent:"AIapply local browser agent",browserOpen:!!context});
  if(req.method==="POST"&&req.url==="/open"){const data=await body(req),url=target(data.url),ctx=await getBrowser(),page=ctx.pages()[0]||await ctx.newPage();await page.goto(url,{waitUntil:"domcontentloaded",timeout:45000});const filled=data.profile?await fillKnownFields(page,data.profile):0;return send(res,200,{status:"opened",title:await page.title(),url:page.url(),filled,note:"Review every field and submit the form yourself."})}
  if(req.method==="POST"&&req.url==="/ai"){const data=await body(req);if(typeof data.prompt!=="string"||data.prompt.length>30000||typeof data.model!=="string"||data.model.length>160)return send(res,400,{error:"A local model and prompt are required."});const r=await fetch("http://127.0.0.1:11434/v1/chat/completions",{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer ollama"},body:JSON.stringify({model:data.model,messages:[{role:"system",content:String(data.system||"You are a careful career assistant. Never invent candidate qualifications.")},{role:"user",content:data.prompt}],temperature:0.35}),signal:AbortSignal.timeout(120000)});const result=await r.json().catch(()=>({}));if(!r.ok)return send(res,r.status,{error:result?.error?.message||"Ollama returned HTTP "+r.status});const content=result?.choices?.[0]?.message?.content;if(!content)return send(res,502,{error:"Ollama returned an empty response."});return send(res,200,{content,provider:"ollama-local"})}
  if(req.method==="POST"&&req.url==="/close"){if(context)await context.close();context=undefined;return send(res,200,{status:"closed"})}
  return send(res,404,{error:"Unknown local agent endpoint."});
 }catch(e){return send(res,400,{error:e instanceof Error?e.message:"Agent error."})}
});
server.listen(PORT,"127.0.0.1",()=>{console.log("\nAIapply local browser agent");console.log("URL: http://127.0.0.1:"+PORT);console.log("Allowed dashboard origin: "+ORIGIN);console.log("Access token: "+TOKEN);console.log("Keep this terminal open while using browser assistance.\n")});
process.on("SIGINT",async()=>{if(context)await context.close();server.close(()=>process.exit(0))});