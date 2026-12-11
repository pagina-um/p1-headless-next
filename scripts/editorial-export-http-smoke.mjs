// Read-only build-time checks. Never print credentials, URLs of backend
// services, article bodies, or response payloads.
import {spawn} from "node:child_process";
import {createServer} from "node:net";
import {randomBytes} from "node:crypto";
import {setTimeout as pause} from "node:timers/promises";

if(process.env.VERCEL_ENV!=="preview"||process.env.VERCEL_GIT_COMMIT_REF!=="feature/editorial-export")process.exit(0);
let child, exited=false, stage="START";
const check=(condition,label)=>{if(!condition)throw new Error(label)};
try {
  const port=await new Promise((resolve,reject)=>{
    const s=createServer();s.once("error",reject);s.listen(0,"127.0.0.1",()=>{const p=s.address().port;s.close(()=>resolve(p))});
  });
  const base="http://127.0.0.1:"+port;
  const root="/admin/exportacao-editorial";
  const user="editorial-smoke", password=randomBytes(24).toString("hex");
  const auth="Basic "+Buffer.from(user+":"+password).toString("base64");
  child=spawn(process.execPath,["node_modules/next/dist/bin/next","start","--hostname","127.0.0.1","--port",String(port)],{
    stdio:"ignore",env:{...process.env,NODE_ENV:"production",ADMIN_USERNAME:user,ADMIN_PASSWORD:password}
  });
  child.on("exit",()=>{exited=true});
  async function req(path,authorized=false){
    return fetch(base+path,{headers:{Host:"localhost:"+port,...(authorized?{Authorization:auth}:{})},
      redirect:"manual",cache:"no-store",signal:AbortSignal.timeout(30000)});
  }
  let anon;
  for(let i=0;i<40&&!exited;i++){try{anon=await req(root);break}catch{}await pause(500)}
  check(anon?.status===401,"PRIVATE_PAGE");
  check((anon.headers.get("cache-control")||"").includes("no-store"),"PRIVATE_CACHE");
  stage="AUTH";
  const apiAnon=await req(root+"/dados");
  check(apiAnon.status===401,"PRIVATE_API");
  const page=await req(root,true);
  check(page.status===200&&(await page.text()).includes("Exportação editorial"),"ADMIN_PAGE");
  stage="INVENTORY";
  const params=new URLSearchParams({kind:"list",from:"2026-12-05",to:"2026-12-11"});
  const items=[], ids=new Map(), cursors=new Set();
  for(let i=0;i<40;i++){
    const r=await req(root+"/dados?"+params,true);
    check(r.ok,"INVENTORY_HTTP_"+r.status);
    const p=await r.json();
    check(Array.isArray(p.items)&&p.cutoff,"INVENTORY_SHAPE");
    for(const item of p.items){
      check(item.date.slice(0,10)>="2026-12-05"&&item.date.slice(0,10)<="2026-12-11","INVENTORY_DATE");
      const signature=JSON.stringify([item.slug,item.date,item.dateGmt]);
      if(ids.has(item.databaseId)){check(ids.get(item.databaseId)===signature,"INVENTORY_CONFLICT");continue;}
      ids.set(item.databaseId,signature);items.push(item);
    }
    if(!p.next)break;
    check(!cursors.has(p.next)&&i<39,"PAGINATION");
    cursors.add(p.next);params.set("after",p.next);params.set("cutoff",p.cutoff);
  }
  check(items.length>0,"EMPTY_WEEK");
  console.log("EDITORIAL_EXPORT INVENTORY_OK count="+items.length);
  stage="ARTICLES";
  let sampled=0, media=null;
  for(const item of items.slice(0,3)){
    const r=await req(root+"/dados?"+new URLSearchParams({kind:"article",id:String(item.databaseId)}),true);
    check(r.ok,"ARTICLE_HTTP_"+r.status);
    const a=(await r.json()).article;
    check(a.databaseId===item.databaseId&&typeof a.content==="string"&&a.content.trim().length>0&&a.title&&a.author?.node?.name,"ARTICLE_BODY");
    media=media||a.featuredImage?.node?.sourceUrl; sampled++;
  }
  console.log("EDITORIAL_EXPORT FULL_TEXT_OK count="+sampled);
  stage="MEDIA";
  const denied=await req(root+"/dados?"+new URLSearchParams({kind:"asset",url:"https://other.invalid/img.jpg"}),true);
  check(denied.status===400,"MEDIA_ALLOWLIST");
  if(media){
    const r=await req(root+"/dados?"+new URLSearchParams({kind:"asset",url:media}),true);
    check(r.ok&&r.headers.get("content-type")?.startsWith("image/"),"MEDIA_HTTP_"+r.status);
    check((await r.arrayBuffer()).byteLength>0,"MEDIA_EMPTY");
    console.log("EDITORIAL_EXPORT MEDIA_OK");
  } else console.log("EDITORIAL_EXPORT MEDIA_NOT_SAMPLED");
  console.log("EDITORIAL_EXPORT HTTP_SMOKE_OK");
} catch(e) {
  console.error("EDITORIAL_EXPORT HTTP_SMOKE_FAILED "+stage+" "+(e instanceof Error&&/^[A-Z_0-9]+$/.test(e.message)?e.message:"ERROR"));
  process.exitCode=1;
} finally {if(child&&!exited)child.kill()}
