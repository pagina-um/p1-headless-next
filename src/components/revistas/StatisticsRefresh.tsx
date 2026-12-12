"use client";
import { useEffect, useTransition, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";

const INTERVAL=30000;

export function StatisticsRefresh() {
  const router=useRouter();
  const [pending,startTransition]=useTransition();
  const last=useRef(0);
  const refresh=useCallback(()=>{
    if(pending)return;
    last.current=Date.now();
    startTransition(()=>router.refresh());
  },[pending,router]);
  useEffect(()=>{
    if(!last.current)last.current=Date.now();
    const tick=()=>{
      if(document.visibilityState==="visible"&&Date.now()-last.current>=INTERVAL)refresh();
    };
    const timer=window.setInterval(tick,1000);
    document.addEventListener("visibilitychange",tick);
    return ()=>{window.clearInterval(timer);document.removeEventListener("visibilitychange",tick);};
  },[refresh]);
  return <div className="flex flex-wrap items-center gap-2">
    <button type="button" onClick={refresh} disabled={pending} className="rounded border border-stone-300 bg-white px-3 py-2 text-sm font-semibold disabled:opacity-60">Actualizar</button>
    <span role="status" className="text-xs text-stone-600">{pending?"A consultar…":"Actualização automática: 30 s"}</span>
  </div>;
}
