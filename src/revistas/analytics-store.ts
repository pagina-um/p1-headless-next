import "server-only";
import { lisbonDay, decodeStats, type Source, type Device, type Stats } from "./analytics-core";
type Series = "semanal" | "cultura";
export const statsKey = (n: number, series: Series = "semanal") =>
  (series === "cultura" ? "revistas:cultura:audiencia:v1:" : "revistas:audiencia:v1:") + n;
// One atomic command per opening; HGETALL cannot see a partially updated issue.
export const INCREMENT_SCRIPT=`
local key=KEYS[1]
local now=tonumber(ARGV[1])
redis.call('HSETNX',key,'first',ARGV[1])
local first=tonumber(redis.call('HGET',key,'first'))
local last=tonumber(redis.call('HGET',key,'last') or '0')
if now>last then redis.call('HSET',key,'last',ARGV[1]) end
redis.call('HINCRBY',key,'total',1)
redis.call('HINCRBY',key,'day:'..ARGV[2],1)
redis.call('HINCRBY',key,'source:'..ARGV[3],1)
redis.call('HINCRBY',key,'device:'..ARGV[4],1)
local elapsed=math.max(0,now-first)
if elapsed<86400000 then redis.call('HINCRBY',key,'window:24h',1) end
if elapsed<172800000 then redis.call('HINCRBY',key,'window:48h',1) end
if elapsed<604800000 then redis.call('HINCRBY',key,'window:7d',1) end
if elapsed<2592000000 then redis.call('HINCRBY',key,'window:30d',1) end
return 1
`;
async function command(path:string,body:unknown,timeout:number):Promise<unknown>{
  const url=process.env.KV_REST_API_URL,token=process.env.KV_REST_API_TOKEN;
  if(!url||!token)throw Error("Statistics unavailable");
  const r=await fetch(url.replace(/\/+$/,"")+path,{method:"POST",cache:"no-store",signal:AbortSignal.timeout(timeout),headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify(body)});
  if(!r.ok)throw Error("Statistics unavailable");
  return await r.json();
}
export async function recordOpening(n:number,source:Source,device:Device,now=new Date(),series:Series="semanal"){
  const r=await command("",["EVAL",INCREMENT_SCRIPT,1,statsKey(n,series),String(now.getTime()),lisbonDay(now),source,device],4000) as {result?:unknown;error?:unknown};
  if(r?.error||Number(r?.result)!==1)throw Error("Counter write failed");
}
export async function readStatistics(numbers:number[],series:Series="semanal"):Promise<Stats[]>{
  const result:Stats[]=[];
  for(let i=0;i<numbers.length;i+=25){
    const group=numbers.slice(i,i+25);
    const rows=await command("/pipeline",group.map(n=>["HGETALL",statsKey(n,series)]),8000);
    if(!Array.isArray(rows)||rows.length!==group.length)throw Error("Statistics unavailable");
    for(let j=0;j<group.length;j++){
      const row=rows[j];if(!row||row.error||!("result" in row))throw Error("Statistics unavailable");
      result.push(decodeStats(group[j],row.result));
    }
  }
  return result;
}
