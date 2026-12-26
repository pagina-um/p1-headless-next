import { WP_URL } from "@/services/config";

export async function coverPhotos(paths:string[]):Promise<Record<string,string>> {
  if(!paths.length) return {};
  try {
    const fields = paths.map((path,i)=>"p"+i+":postBy(slug:"+JSON.stringify(path.split("/").pop())+"){featuredImage{node{sourceUrl}}}").join(" ");
    const response=await fetch(WP_URL+"graphql",{
      method:"POST", headers:{"Content-Type":"application/json"},
      body:JSON.stringify({query:"query MemoryImages { "+fields+" }"}),
      next:{revalidate:21600}, signal:AbortSignal.timeout(3500),
    });
    const data=(await response.json()).data;
    const result:Record<string,string>={};
    paths.forEach((path,i)=>{
      const url=data?.["p"+i]?.featuredImage?.node?.sourceUrl;
      if(typeof url==="string" && /^https?:/.test(url)) result[path]=url.replace(/^http:/,"https:");
    });
    return result;
  } catch {return {}}
}
