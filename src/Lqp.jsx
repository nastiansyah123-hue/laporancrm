import React,{useEffect,useState} from 'react';
import {supabase} from './db.js';
import {omzet} from './omzet.js';
import {today,number,money} from './model.js';

export default function Lqp({summary=false,products=[]}){
 const [feed,setFeed]=useState(null),[error,setError]=useState(false);
 const [start,setStart]=useState(()=>today().slice(0,7)+'-01'),[end,setEnd]=useState(today);
 const [keyword,setKeyword]=useState(''),[category,setCategory]=useState('');
 const [reload,setReload]=useState(0);
 useEffect(()=>{
   if(!supabase)return;
   let active=true;
   async function load(){
     const {data,error}=await supabase.from('crm_lqp_feed').select('items,synced_at').eq('id',1).maybeSingle();
     if(active){setError(!!error||!data);setFeed(data);}
   }
   load();
   const timer=setInterval(load,300000);
   return ()=>{active=false;clearInterval(timer)};
 },[reload]);
 const rows=(feed?.items||[]).filter(r=>r.tanggal>=start&&r.tanggal<=end&&
   (!category||r.kategori===category)&&[r.nama_cs,r.produk,r.kode].join(' ').toLowerCase().includes(keyword.trim().toLowerCase()));
 const amounts=React.useMemo(()=> (feed?.items||[]).map(r=>omzet(r,products)),[feed,products]);
 const byRow=new Map((feed?.items||[]).map((r,i)=>[r,amounts[i]]));
 const priced=rows.map(r=>byRow.get(r)).filter(Number.isFinite);
 const missing=rows.length-priced.length;
 const revenue=priced.length?money(priced.reduce((a,b)=>a+b,0)):'—';
 const total=key=>rows.reduce((n,r)=>n+Number(r[key]||0),0);
 const sum=key=>number(total(key));
 const closing=total('total_closing'), units=total('total_botol');
 return <>
   <div className="filters">
    <label>Dari <input type="date" value={start} onChange={e=>setStart(e.target.value)}/></label>
    <label>Sampai <input type="date" value={end} onChange={e=>setEnd(e.target.value)}/></label>
    <select aria-label="Kategori" value={category} onChange={e=>setCategory(e.target.value)}>
     <option value="">Semua kategori</option>
     {['Repeat Order Sales','Repeat Order Reseller','Cross Sales'].map(k=><option key={k}>{k}</option>)}
    </select>
    <input type="search" placeholder="Cari CS, produk, atau SKU" value={keyword} onChange={e=>setKeyword(e.target.value)}/>
    <button className="primary" onClick={()=>setReload(n=>n+1)}>Muat ulang</button>
   </div>
   {!feed?<p role="status">{!supabase?'Tersedia di mode server.':error?'Rekap belum tersedia. Periksa sinkronisasi KPG dan akses admin.':'Memuat rekap…'}</p>:
   <>
   {summary&&<>
    <div className="stats">
     {[[missing?'Omzet sementara':'Total omzet',revenue],['Total closing',number(closing)],['Total botol',number(units)],['Botol per closing',closing?(units/closing).toFixed(2):'—']].map(([title,value])=>
       <div key={title} className="stat"><div className="stat-top">{title}</div><h2>{value}</h2></div>)}
    </div>
    <p>Omzet memakai harga paket aktif saat ini, termasuk untuk laporan lama. Cross Sales memakai harga Sales.</p>
   </>}
   {missing>0&&<p role="status">{missing} dari {rows.length} baris belum masuk omzet. Cek kolom Omzet dan menu Produk &amp; Harga.</p>}
   <section className="panel">
    <div className="panel-heading"><strong>{sum('total_closing')} closing · {sum('total_botol')} botol · {rows.length} baris · {missing?'Subtotal':'Omzet'} {revenue}</strong>
    <small>Sinkron terakhir {new Date(feed.synced_at).toLocaleString('id-ID',{timeZone:'Asia/Jakarta'})} WIB</small></div>
    {Date.now()-Date.parse(feed.synced_at)>900000&&<div className="error">Data belum diperbarui selama lebih dari 15 menit.</div>}
    <div style={{overflowX:'auto'}}><table><thead><tr>{['Tanggal','CS','Kategori','SKU','Produk','Closing','Botol','Omzet'].map(t=><th key={t}>{t}</th>)}</tr></thead>
    <tbody>{rows.map((r,i)=><tr key={i}><td>{r.tanggal}</td><td>{r.nama_cs}</td><td>{r.kategori}</td><td>{r.kode}</td><td>{r.produk}</td><td>{number(r.total_closing)}</td><td>{number(r.total_botol)}</td><td>{Number.isFinite(byRow.get(r))?money(byRow.get(r)):byRow.get(r)}</td></tr>)}</tbody></table></div>
    {!rows.length&&<div className="empty">Tidak ada laporan untuk filter ini.</div>}
   </section></>}
 </>;
}
