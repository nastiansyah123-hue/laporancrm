import React,{useState,useEffect,useRef} from 'react'
import {Plus,Trash2,Download,Save} from 'lucide-react'
import {supabase} from './db.js'

const sku='PRIMA HRB NMA YOU TBY ORI KOI MRP MAK ONR TEH NSR NRA JAHE'.split(' ')
const upper=x=>String(x||'').trim().toUpperCase()
const clean=x=>upper(x).replace(/^CS +/,'')
const name=x=>upper(x).replace(/^(CS|CRM) +/,'')
const blank=produk=>({produk,cs:'',agent:''})
const pad=a=>a.filter(r=>r.produk||r.cs||r.agent)
const localDate=s=>s?.split('-').reverse().join('/')||''
export default function MasterOO({uid,day,date}){
 const [data,set]=useState(null),[rows,edit]=useState([]),[busy,wait]=useState(true),[msg,say]=useState('')
 const [meta,update]=useState({}),[dirty,mark]=useState(false)
 const seq=useRef(0)
 const key='oo-v1:'+uid+':'+day
 const active=data?.agents.filter(a=>a.aktif)||[]
 const label=a=>a.nama+(active.filter(b=>name(a.nama)===name(b.nama)).length>1?' · '+a.id.slice(0,8):'')
 async function request(draft=null){
  const n=++seq.current
  wait(true);say('')
  try{
   if(!supabase)throw Error('Masuk ke Laporan CRM untuk mengelola aturan.')
   const {data:{session}}=await supabase.auth.getSession()
   if(session?.user?.id!==uid)throw Error('Masuk kembali ke Laporan CRM.')
   const response=await fetch('/api/resi',{method:'POST',headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:JSON.stringify({h:day,action:draft?'publish':'oo',draft})})
   if(!response.ok)throw Error(({400:'Periksa kembali baris dan status akun.',403:'Hanya admin atau SPV aktif.',409:'Jadwal diubah admin lain. Ekspor draf lalu muat ulang.',424:'Jalankan Master-OO.sql di Supabase CRM Order.',503:'Koneksi Vercel belum siap. Hubungi pemilik proyek.'})[response.status]||'Gagal memuat aturan. Periksa koneksi lalu coba lagi.')
   const x=await response.json()
   if(seq.current!==n)return
   set(x)
   let saved
   try{if(draft)sessionStorage.removeItem(key);else saved=JSON.parse(sessionStorage.getItem(key))}catch{}
   const restore=saved?.versi===x.versi&&saved?.sumber===x.sumber
   edit(pad(restore?saved.rows:x.aturan))
   update(restore?saved.meta:{resi:x.resi||'',bagi:x.bagi||'',catatan:x.catatan||''})
   mark(!!restore)
   say(draft?'Terbit. Agent dapat memuat ulang Ambil Data CS & CRM untuk tanggal ini.':restore?'Draf tab ini dipulihkan. Belum diterbitkan.':'')
  }catch(e){if(seq.current===n)say(e.message)}
  finally{if(seq.current===n)wait(false)}
 }
 useEffect(()=>{set(null);mark(false);if(day)request();return ()=>{seq.current++}},[day,uid])
 useEffect(()=>{if(dirty&&data&&!busy){
  try{sessionStorage.setItem(key,JSON.stringify({rows,meta,versi:data.versi,sumber:data.sumber}))}catch{say('Draf lokal tidak tersimpan. Ekspor CSV sebagai cadangan.')}
 }},[dirty,data,rows,meta,busy])
 const change=next=>{edit(next);mark(true);say('')}
 const products=[...new Set(rows.map(r=>r.produk))]
 const group=p=>rows.flatMap((r,i)=>r.produk===p?[i]:[])
 const filled=rows.map((r,i)=>({...r,cs:clean(r.cs),i})).filter(r=>r.cs||r.agent)
 const focus=(i,col)=>requestAnimationFrame(()=>document.getElementById('oo-'+i+'-'+col)?.focus())
 function add(product){
  const indices=group(product)
  if(indices.length)return focus(indices[0],0)
  edit([...rows,...Array.from({length:3},()=>blank(product))])
  focus(rows.length,0)
 }
 function enter(e,i,col){
  if(e.key!=='Enter'||e.isComposing)return
  e.preventDefault()
  const indices=group(rows[i].produk)
  const next=indices[indices.indexOf(i)+1]
  if(next===undefined)edit([...rows,blank(rows[i].produk)])
  focus(next??rows.length,col)
 }
 function paste(e,i){
  const raw=e.clipboardData.getData('text/plain')
  if(!raw.includes('\t')&&!raw.includes('\n'))return
  e.preventDefault()
  const next=rows.slice(), product=rows[i].produk
  const slots=group(product).filter(j=>j>=i&&!rows[j].cs&&!rows[j].agent)
  let count=0
  for(const line of raw.split(/\r?\n/)){
   if(!line.trim())continue
   const parts=line.split('\t')
   if(parts.length===2)parts.unshift(product)
   const [p,c,a,...extra]=parts
   if(upper(p)==='PRODUK'&&upper(c)==='CS'||upper(c)==='CS'&&['CRM','AGENT CRM'].includes(upper(a)))continue
   const agents=active.filter(b=>name(b.nama)===name(a)||upper(label(b))===upper(a))
   if(extra.length||!sku.includes(upper(p))||!clean(c)||agents.length!==1)return say('Tempel dibatalkan. Periksa produk, CS dan agent baris '+(count+1)+'.')
   const j=upper(p)===product?slots.shift():undefined
   next[j??next.length]={produk:upper(p),cs:clean(c),agent:agents[0].id}
   count++
  }
  if(count)change(next)
 }
 function publish(){
  if(!meta.resi||!meta.bagi||meta.resi<day||meta.bagi<meta.resi)return say('Periksa urutan tanggal OO, resi dan pembagian.')
  if(!filled.length||filled.length>1000)return say('Isi 1 sampai 1.000 baris.')
  const seen=new Set()
  for(const r of filled){
   const id=JSON.stringify([r.produk,r.cs,r.agent])
   if(!sku.includes(r.produk)||!r.cs||r.cs.length>100||!active.some(a=>a.id===r.agent))return say('Lengkapi produk, CS dan agent aktif di baris '+(r.i+1)+'.')
   if(seen.has(id))return say('Pembagian identik di baris '+(r.i+1)+'. Hapus duplikatnya.')
   seen.add(id)
  }
  if(confirm('Terbitkan '+filled.length+' aturan untuk OO '+localDate(day)+'? Aturan pada tanggal ini akan diganti. Riwayat pengambilan tetap.'))request({...meta,versi:data.versi,aturan:filled.map(({cs,produk,agent})=>({cs,produk,agent}))})
 }
 function download(){
  const lines=[['Produk','CS','CRM'],...filled.map(r=>[r.produk,r.cs,data.agents.find(a=>a.id===r.agent)?.nama||''])]
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob(['\ufeff'+lines.map(row=>row.map(v=>'"'+v.replace(/^\s*[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}))
  a.download='OO-'+day+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
 }
 const switchDay=v=>{if(v&&v!==day){set(null);wait(true);date(v)}}
 return <section className="panel oo">
 <style>{'.oo{padding:20px;min-width:0}.oo .bar{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:12px 0}.oo label{display:grid;gap:7px;font-size:13px;font-weight:600}.oo input,.oo select{max-width:100%;min-width:0}.oo .grid{overflow:auto;max-height:52vh}.oo table{min-width:625px;width:100%}.oo td{padding:4px}.oo td input,.oo td select{width:100%;border-color:transparent;background:transparent}.oo td:focus-within{outline:2px solid var(--cyan);outline-offset:-2px}.oo p{color:var(--muted);font-size:14px;line-height:1.6}.oo .bad{color:#bd5921}.oo button:disabled{opacity:.55}.oo .bar strong{margin-right:auto}'}</style>
 <div className="bar"><strong>Jadwal OO</strong>
 <select disabled={busy||!data} aria-label="Jadwal tersimpan" value="" onChange={e=>switchDay(e.target.value)}><option value="">Jadwal tersimpan</option>{data?.jadwal.map(v=><option key={v} value={v}>{localDate(v)}</option>)}</select>
 <button disabled={busy} onClick={()=>{if(!dirty||confirm('Buang draf lokal dan muat ulang?')){sessionStorage.removeItem(key);request()}}}>Muat ulang</button></div>
 <div className="bar"><label>Tanggal OO<input type="date" value={day} disabled={busy} onChange={e=>switchDay(e.target.value)}/></label>
 {Object.entries({resi:'Tanggal resi',bagi:'Tanggal pembagian',catatan:'Catatan'}).map(([k,t])=><label key={k} style={k==='catatan'?{flex:'1 1 190px'}:{}}>{t}<input type={k==='catatan'?'text':'date'} min={k==='bagi'?meta.resi||day:day} disabled={!data||busy} value={meta[k]||''} maxLength={500} placeholder="Hari libur, jam pembagian" onChange={e=>{update({...meta,[k]:e.target.value});mark(true);say('')}}/></label>)}</div>
 <p role="status">{busy?'Memproses jadwal…':msg}</p>
 {data&&<>
 <p>{data.versi?'Jadwal terbit · revisi '+data.versi:data.sumber?'Draf dari OO '+localDate(data.sumber):'Jadwal baru'}{dirty?' · Perubahan belum terbit':''}. Pilih tanggal OO lain untuk membuat jadwal. Tanggal resi dan pembagian hanya sebagai pengingat.</p>
 <div className="bar"><strong>{new Set(filled.map(r=>r.produk).filter(Boolean)).size} produk · {filled.length} baris</strong>
 <button disabled={busy||!filled.length} onClick={download}><Download size={16}/>Ekspor CSV</button>
 <button className="primary" disabled={busy||!filled.length} onClick={publish}><Save size={16}/>Terbitkan OO</button></div>
 <datalist id="oo-cs">{data.cs.map(c=><option key={c} value={c}/>)}</datalist>
 <div className="bar"><select aria-label="Tambah produk" disabled={busy} value="" onChange={e=>add(e.target.value)}><option value="" disabled>+ Pilih produk</option>{sku.map(p=><option key={p} value={p}>{p}{products.includes(p)?' · buka':''}</option>)}</select>
 <p>Pilih produk sekali untuk satu kotak. Tempel CS dan Agent CRM dari Excel, atau tiga kolom dengan Produk di awal. Baris terisi tetap ada.</p></div>
 <div style={{display:'grid',gap:18,gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,470px),1fr))',alignItems:'start'}}>
 {products.map(product=><section key={product} style={{minWidth:0,border:'1px solid #82979955',borderRadius:14,padding:'0 14px'}}>
 <div className="bar"><strong>{product||'Draf tanpa produk'} · {filled.filter(r=>r.produk===product).length} baris</strong>
 {!product&&<select aria-label="Produk draf" value="" onChange={e=>change(rows.map(r=>r.produk?r:{...r,produk:e.target.value}))}><option value="">Pilih produk</option>{sku.map(p=><option key={p}>{p}</option>)}</select>}
 <button disabled={busy} onClick={()=>{edit([...rows,blank(product)]);focus(rows.length,0)}}><Plus size={16}/>Tambah baris</button></div>
 <div className="grid"><table style={{minWidth:375,tableLayout:'fixed'}}><thead><tr><th style={{width:44}}>#</th><th>CS</th><th>Agent CRM</th><th style={{width:48}}/></tr></thead><tbody>
 {group(product).map(i=>{
 const r=rows[i]
 const attrs=(k,c)=>({id:'oo-'+i+'-'+c,disabled:busy,value:r[k],onKeyDown:e=>enter(e,i,c),onChange:e=>change(rows.map((x,j)=>i===j?{...x,[k]:e.target.value}:x))})
 return <tr key={i} onPaste={e=>paste(e,i)}><td>{i+1}</td>
 <td><input aria-label={'CS '+(i+1)} list="oo-cs" placeholder="Nama CS" {...attrs('cs',0)}/></td>
 <td><select aria-label={'Agent '+(i+1)} {...attrs('agent',1)}><option value="">Pilih agent</option>{r.agent&&!active.some(a=>a.id===r.agent)&&<option value={r.agent} disabled>Nonaktif · pilih ulang</option>}{active.map(a=><option key={a.id} value={a.id}>{label(a)}</option>)}</select></td>
 <td><button aria-label={'Hapus baris '+(i+1)} disabled={busy} onClick={()=>change(rows.filter((_,j)=>j!==i))}><Trash2 size={15}/></button></td></tr>})}
 </tbody></table></div></section>)}</div>
 <p>Enter untuk turun di produk yang sama. Baris kosong tidak ikut diterbitkan. OO hanya panduan.</p>
 </>}</section>
}
