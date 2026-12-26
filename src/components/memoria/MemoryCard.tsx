"use client";
import {useEffect,useRef,useState} from "react";
import styles from "./MemoryCard.module.css";

type Cover={id:string;title:string;summary:string;count:number;ink:string;image?:string};
export function MemoryCard({horizontal,slot,admin}:{horizontal:boolean;slot:string;admin:boolean}){
  const [covers,setCovers]=useState<Cover[]>([]);
  const [index,select]=useState(0);
  const started=useRef(false);
  const key="p1.home.memoria."+slot;
  const total=covers.length;
  useEffect(()=>{
    const controller=new AbortController();
    fetch("/api/memoria/capas",{signal:controller.signal}).then(async res=>{
      if(!res.ok)return;
      const data:Cover[]=await res.json();
      if(controller.signal.aborted||!Array.isArray(data)||!data.length||started.current)return;
      started.current=true;
      let first=0;
      if(!admin){
        first=Math.floor(Math.random()*data.length);
        try{
          const previous=localStorage.getItem(key);
          const last=data.findIndex(d=>d.id===previous);
          if(last>=0)first=(last+1)%data.length;
          localStorage.setItem(key,data[first].id);
        }catch{/* Random first cover if storage is disabled. */}
      }
      select(first);
      setCovers(data);
    }).catch(()=>{/* The permanent archive link stays available. */});
    return ()=>controller.abort();
  },[key,admin]);
  const active=covers[index];
  function turn(step:number){
    const next=(index+step+total)%total;
    select(next);
    if(!admin)try{localStorage.setItem(key,covers[next].id)}catch{}
  }
  useEffect(()=>{
    if(admin||!total)return;
    const restore=(event:PageTransitionEvent)=>{
      if(event.persisted){
        let last=index;
        try{const id=localStorage.getItem(key);const found=covers.findIndex(d=>d.id===id);if(found>=0)last=found}catch{}
        const next=(last+1)%total;
        select(next);
        try{localStorage.setItem(key,covers[next].id)}catch{}
      }
    };
    window.addEventListener("pageshow",restore);
    return ()=>window.removeEventListener("pageshow",restore);
  },[admin,total,index,covers,key]);
  return <aside aria-label="Memória" className={styles.frame} style={{backgroundColor:active?.ink??"#183e47",pointerEvents:admin?"none":undefined}}>
    <div className={horizontal?styles.wide:styles.tall}>
      <a className={styles.mast} href={admin?undefined:"/memoria"}>
        <span className="font-instrument">Memória</span>
        <span>{total?total+" dossiers":"Arquivo temático"} ↗</span>
      </a>
      {active&&<a className={styles.story} href={admin?undefined:"/memoria/"+active.id} aria-live="polite">
        <div className={styles.photo}>
          <span aria-hidden="true" className="font-instrument">{String(index+1).padStart(2,"0")}</span>
          {active.image&&<img key={active.id} alt="" src={active.image} onError={e=>e.currentTarget.hidden=true}/>}
        </div>
        <div className={styles.text}>
          <h2 className="font-instrument">{active.title}</h2>
          <p>{active.summary}</p>
          <strong>{active.count} artigos · Ler o dossier ↗</strong>
        </div>
      </a>}
      {!active&&<a className={styles.fallback} href={admin?undefined:"/memoria"}>Consultar o arquivo do PÁGINA UM ↗</a>}
      {total>1&&<div className={styles.bottom}>
        <a href={admin?undefined:"/memoria#dossiers"}>Todos os dossiers ↗</a>
        <button disabled={admin} type="button" aria-label="Dossier anterior" onClick={()=>turn(-1)}>←</button>
        <span>{index+1} / {total}</span>
        <button disabled={admin} type="button" aria-label="Dossier seguinte" onClick={()=>turn(1)}>→</button>
      </div>}
    </div>
  </aside>;
}
