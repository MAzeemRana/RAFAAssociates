'use client';
import {useState,useEffect} from 'react';
export default function Opportunities({q='',location='',compact=false}){
 const [rows,set]=useState([]),[kind,choose]=useState(''),[field,filter]=useState(''),[limit,more]=useState(12);
 useEffect(()=>{fetch('/api/opportunities').then(r=>r.json()).then(set).catch(()=>set([]))},[]);
 if(!rows.length)return null;
 const has=(a,b)=>a.toLowerCase().includes(b.trim().toLowerCase());
 const list=rows.filter(x=>(!kind||kind===x.kind)&&(!field||field===x.profession)&&has([x.title,x.employer,x.profession,x.kind].join(' '),q)&&has(x.place,location));
 return <section className="discovery section-wrap" id="latest"><h2>Latest opportunities</h2>
 <div className="choices">{Object.entries({all:'All',job:'Jobs',scholarship:'Scholarships',other:'Internships & more'}).map(([k,v])=><button key={k} aria-pressed={(kind||'all')===k} onClick={()=>choose(k==='all'?'':k)}>{v}</button>)}
 <select aria-label="Profession" value={field} onChange={e=>filter(e.target.value)}><option value="">All professions</option>{[...new Set(rows.map(x=>x.profession))].sort().map(x=><option key={x}>{x}</option>)}</select></div>
 {list.slice(0,compact?5:limit).map(x=><article className="listing" key={x.id}><div><small>{x.profession} · {x.kind}</small><h3>{x.title}</h3><p>{x.employer} · {x.place} · Listed through {x.closes}</p></div><a href={x.apply_url} rel="noopener noreferrer" target="_blank">Apply ↗<small>{new URL(x.apply_url).hostname}</small></a></article>)}
 {!list.length&&<p>No matching external listings.</p>}
 {compact?<a className="text-link" href="/jobs">Explore all opportunities →</a>:list.length>limit&&<button onClick={()=>more(limit+12)}>Show more</button>}</section>
}
