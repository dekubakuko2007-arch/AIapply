import http from "node:http";
import crypto from "node:crypto";
import { chromium } from "playwright";
const PORT=Number(process.env.PORT||8787);
const ORIGIN=process.env.AIAPPLY_ORIGIN||"http://localhost:3000";
const TOKEN=process.env.AIAPPLY_AGENT_TOKEN||crypto.randomBytes(24).toString("hex");
const DATA_DIR=process.env.AIAPPLY_BROWSER_DIR||new URL("./.aiapply-browser",import.meta.url).pathname;
let context;
function send(res,status,body){res.writeHead(status,{"Content-Type":"application/json","Access-Control-Allow-Origin":ORIGIN,"Access-Control-Allow-Headers":"Content-Type, Authorization","Access-Control-Allow-Methods":"GET, POST, OPTIONS","Vary":"Origin"});res.end(JSON.stringify(body))}
function auth(req){return req.headers.authorization==="Bearer "+TOKEN}
function body(req){return new Promise((resolve,reject)=>{let data="";req.on("data",c=>{data+=c;if(data.length>100000)reject(Error("Request too large"))});req.on("end",()=>{try{resolve(JSON.parse(data||"{}"))}catch{reject(Error("Invalid JSON"))}});req.on("error",reject)})}
function target(value){const u=new URL(String(value||""));if(u.protocol!=="https:")throw Error("Only HTTPS application pages can be opened.");if(["localhost","127.0.0.1","::1"].includes(u.hostname))throw Error("Local URLs are not allowed.");return u.toString()}
async function getBrowser(){if(!context)context=await chromium.launchPersistentContext(DATA_DIR,{headless:false,viewport:{width:1440,height:950}});return context}
const server=http.createServer(async(req,res)=>{
 if(req.method==="OPTIONS")return send(res,204,{});
 if(!auth(req))return send(res,401,{error:"Unauthorized local agent token."});
 try{
  if(req.method==="GET"&&req.url==="/health")return send(res,200,{status:"ok",agent:"AIapply local browser agent",browserOpen:!!context});
  if(req.method==="POST"&&req.url==="/open"){const data=await body(req),url=target(data.url),ctx=await getBrowser(),page=ctx.pages()[0]||await ctx.newPage();await page.goto(url,{waitUntil:"domcontentloaded",timeout:45000});return send(res,200,{status:"opened",title:await page.title(),url:page.url(),note:"Review and submit the form yourself."})}
  if(req.method==="POST"&&req.url==="/close"){if(context)await context.close();context=undefined;return send(res,200,{status:"closed"})}
  return send(res,404,{error:"Unknown local agent endpoint."});
 }catch(e){return send(res,400,{error:e instanceof Error?e.message:"Agent error."})}
});
server.listen(PORT,"127.0.0.1",()=>{console.log("\nAIapply local browser agent");console.log("URL: http://127.0.0.1:"+PORT);console.log("Allowed dashboard origin: "+ORIGIN);console.log("Access token: "+TOKEN);console.log("Keep this terminal open while using browser assistance.\n")});
process.on("SIGINT",async()=>{if(context)await context.close();server.close(()=>process.exit(0))});