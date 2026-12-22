"use client";
import { useState,useEffect } from "react";
import { culturaIssues } from "@/revistas/cultura";
import { FIRST_ISSUE } from "@/revistas/seed";
import { type Revista } from "@/revistas/model";
import { RevistaCard } from "./RevistaCard";
export function RevistaPreview({cultura=false}:{cultura?:boolean}) {
  const [issue,setIssue]=useState<Revista>(cultura ? culturaIssues[0] : FIRST_ISSUE);
  useEffect(()=>{
    const abort=new AbortController();
    fetch((cultura?"/cultura":"")+"/revistas/ultima",{signal:abort.signal,cache:"no-store"})
      .then(r=>r.ok?r.json():null).then(d=>{if(d?.issue)setIssue(d.issue);}).catch(()=>{});
    return ()=>abort.abort();
  },[cultura]);
  return <RevistaCard issue={issue} cultura={cultura} isAdmin/>;
}
