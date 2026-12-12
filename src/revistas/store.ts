import "server-only";
import { FIRST_ISSUE } from "./seed";
import { REVISTAS_KEY, REVISTAS_TAG, parseMagazine, sortIssues, type Revista } from "./model";

function credentials() {
  const url=process.env.KV_REST_API_URL, token=process.env.KV_REST_API_TOKEN;
  if (!url || !token) throw new Error("Arquivo de revistas não configurado.");
  return {url:url.replace(/\/+$/,""),token};
}

async function redisRead(path: string, fresh: boolean): Promise<unknown> {
  const {url,token}=credentials();
  const response=await fetch(url+path,{
    headers:{Authorization:"Bearer "+token}, signal:AbortSignal.timeout(8000),
    ...(fresh ? {cache:"no-store" as const} : {cache:"force-cache" as const,next:{tags:[REVISTAS_TAG],revalidate:300}}),
  });
  if (!response.ok) throw new Error("Arquivo de revistas indisponível.");
  const data=await response.json();
  if (data.error) throw new Error("Arquivo de revistas indisponível.");
  return data.result;
}

function decode(value: unknown): Revista {
  return parseMagazine(typeof value==="string" ? JSON.parse(value) : value);
}
export async function listRevistas(fresh=false): Promise<Revista[]> {
  const issues=new Map<number,Revista>([[1,FIRST_ISSUE]]);
  try {
    const data=await redisRead("/hgetall/"+REVISTAS_KEY,fresh);
    if (data===null || data===undefined) return sortIssues(Array.from(issues.values()));
    const values:unknown[] = Array.isArray(data) ? data.filter((_,i)=>i%2===1) :
      typeof data==="object" ? Object.values(data as Record<string,unknown>) : [];
    for(const value of values) {
      const row=decode(value);
      issues.set(row.number,row);
    }
    return sortIssues(Array.from(issues.values()));
  } catch(e) {
    if(fresh) throw e;
    // Do not make the entire news homepage unavailable if Redis is down.
    console.error("Magazine catalogue read failed");
    return [FIRST_ISSUE];
  }
}

export async function getRevista(number:number):Promise<Revista|undefined> {
  try {
    const value=await redisRead("/hget/"+REVISTAS_KEY+"/"+number,false);
    if(value!==null && value!==undefined) return decode(value);
  } catch {
    console.error("Magazine lookup failed");
  }
  return number===1 ? FIRST_ISSUE : undefined;
}
export async function saveRevista(row: Revista) {
  const {url,token}=credentials();
  // One independent hash field per edition. Corrections never overwrite other editions.
  const response=await fetch(url,{
    method:"POST",cache:"no-store",signal:AbortSignal.timeout(10000),
    headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},
    body:JSON.stringify(["HSET",REVISTAS_KEY,String(row.number),JSON.stringify(row)]),
  });
  if(!response.ok) throw new Error("Não foi possível guardar a edição.");
  const body=await response.json();
  if(body.error || (body.result!==0 && body.result!==1)) throw new Error("Não foi possível guardar a edição.");
}
