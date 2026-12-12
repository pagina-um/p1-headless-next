"use client";
import { useState,useEffect } from "react";
import { FIRST_ISSUE } from "@/revistas/seed";
import { type Revista } from "@/revistas/model";
import { RevistaCard } from "./RevistaCard";
export function RevistaPreview() {
  const [issue,setIssue]=useState<Revista>(FIRST_ISSUE);
  useEffect(()=>{
    const abort=new AbortController();
    fetch("/revistas/ultima",{signal:abort.signal,cache:"no-store"})
      .then(r=>r.ok?r.json():null).then(d=>{if(d?.issue)setIssue(d.issue);}).catch(()=>{});
    return ()=>abort.abort();
  },[]);
  return <RevistaCard issue={issue} isAdmin/>;
}
