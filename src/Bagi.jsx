import React,{useState} from 'react'
import {CalendarDays,Copy,Plus,Trash2,Download,Check,Layers} from 'lucide-react'
import './bagi.css'
const empty=()=>['','','']
const fresh=()=>({oo:'',resi:'',bagi:'',note:'',rows:Array.from({length:5},empty)})
const names=['Produk','CS','CRM']
const norm=x=>x.trim().toUpperCase()
const date=x=>'OO '+new Date(x+'T12:00').toLocaleDateString('id-ID',{day:'numeric',month:'short',year:'numeric'})
export default function Bagi({user='offline'}){
 const key='jadwal-oo-v1-'+user
 const [list,setList]=useState(()=>{try{return JSON.parse(localStorage.getItem(key)||'[]')}catch{return []}})
 const [d,set]=useState(()=>list[0]||fresh()),[dirty,mark]=useState(false),[msg,say]=useState('')
 const update=p=>{set({...d,...p});mark(true);say('')}
 function open(x){if(dirty&&!confirm('Tinggalkan perubahan yang belum disimpan?'))return;set(x);mark(false);say('')}
 function store(next,x){try{localStorage.setItem(key,JSON.stringify(next))}catch{return say('Penyimpanan gagal. Coba ekspor CSV.')}
 setList(next);openSaved(x)}
 function openSaved(x){set(x);mark(false);say('')}
 const filled=d.rows.filter(r=>r.some(norm))
 const pairs=filled.map(([p,c])=>JSON.stringify([norm(p),norm(c)]))
 const dup=new Set(pairs.filter((v,i)=>pairs.indexOf(v)!==i))
 function save(){
 if(!d.oo||!d.resi||!d.bagi)return say('Lengkapi ketiga tanggal.')
 if(list.some(x=>x.oo===d.oo&&x.id!==d.id))return say('Tanggal OO sudah dipakai. Buka jadwal yang ada.')
 if(!filled.length||filled.some(r=>!r.every(norm)))return say('Isi Produk, CS, dan CRM pada setiap baris yang digunakan.')
 if(dup.size)return say('Periksa pasangan produk dan CS yang berulang.')
 const x={...d,id:d.id||crypto.randomUUID(),rows:filled.map(r=>r.map(s=>s.trim()))}
 store([x,...list.filter(y=>y.id!==x.id)].sort((a,b)=>b.oo.localeCompare(a.oo)),x)
 }
 function paste(e,i,j){
 const s=e.clipboardData.getData('text/plain').replace(/\r/g,'').trimEnd()
 if(!/[\t\n]/.test(s))return
 e.preventDefault()
 const grid=s.split('\n').map(line=>line.split('\t'))
 if(grid[0].map(norm).join()==='PRODUK,CS,CRM')grid.shift()
 if(grid.some(r=>r.length+j>3))return say('Tempel satu blok Produk, CS, CRM mulai dari kolom Produk.')
 const rows=d.rows.map(r=>[...r])
 grid.forEach((r,k)=>{rows[i+k]??=empty();r.forEach((v,l)=>rows[i+k][j+l]=v.trim())})
 update({rows})
 }
 function csv(){
 const data=[['Tanggal OO','Tanggal resi','Tanggal bagi',...names,'Catatan'],...filled.map(r=>[d.oo,d.resi,d.bagi,...r,d.note])]
 const text=data.map(r=>r.map(s=>'"'+s.replace(/^([\s]*[=+@-])/,"'$1").replaceAll('"','""')+'"').join(',')).join('\r\n')
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff',text],{type:'text/csv'}));a.download='OO-'+(d.oo||'draf')+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 }
 return <div className="oo">
 <div className="bar"><b><Layers/>Jadwal OO</b><select aria-label="Jadwal tersimpan" value={d.id||''} onChange={e=>open(list.find(x=>x.id===e.target.value)||fresh())}><option value="">Jadwal baru</option>{list.map(x=><option key={x.id} value={x.id}>{date(x.oo)}</option>)}</select>
 <button onClick={()=>open(fresh())}><Plus/>Jadwal baru</button>
 <button disabled={!d.id} onClick={()=>open({...fresh(),rows:d.rows.map(r=>[...r])})}><Copy/>Salin pembagian</button></div>
 <section><div className="fields">{[['oo','Tanggal OO'],['resi','Tanggal resi'],['bagi','Tanggal pembagian'],['note','Catatan']].map(([k,label])=><label key={k}>{label}<input type={k==='note'?'text':'date'} placeholder="Hari libur, jam pembagian…" value={d[k]} onChange={e=>update({[k]:e.target.value})}/></label>)}</div></section>
 <section><div className="bar pad"><b><CalendarDays/>{d.oo?date(d.oo):'Pembagian per produk'}</b><small>{new Set(filled.map(r=>norm(r[0])).filter(Boolean)).size} produk · {filled.length} baris</small>
 <button disabled={!filled.length} onClick={csv}><Download/>Ekspor CSV</button></div>
 <div className="scroll"><table><thead><tr><th>#</th>{names.map(n=><th key={n}>{n}</th>)}<th/></tr></thead>
 <tbody>{d.rows.map((r,i)=><tr key={i} className={dup.has(JSON.stringify(r.slice(0,2).map(norm)))?'dup':''}><td>{i+1}</td>{r.map((v,j)=><td key={j}><input aria-label={names[j]+' '+(i+1)} value={v} placeholder={i===0?['Nama produk','Nama CS','Nama agent'][j]:''} onPaste={e=>paste(e,i,j)} onChange={e=>update({rows:d.rows.map((a,k)=>k===i?a.map((s,l)=>j===l?e.target.value:s):a)})}/></td>)}<td><button aria-label={'Hapus baris '+(i+1)} onClick={()=>update({rows:d.rows.length===1?[empty()]:d.rows.filter((_,k)=>k!==i)})}><Trash2/></button></td></tr>)}</tbody></table></div>
 <div className="bar pad"><button onClick={()=>update({rows:[...d.rows,empty()]})}><Plus/>Tambah baris</button><small>Tempel tiga kolom dari Excel mulai di sel Produk.</small></div></section>
 <div className="bar"><small role="status">{msg|| (dirty?'Belum disimpan':d.id?'Tersimpan di browser ini':'Penyimpanan lokal di browser ini')}</small>
 {d.id&&<button onClick={()=>{if(confirm('Hapus jadwal tersimpan ini?'))store(list.filter(x=>x.id!==d.id),fresh())}}>Hapus jadwal</button>}
 <button className="save" onClick={save}><Check/>Simpan jadwal</button></div></div>
}
