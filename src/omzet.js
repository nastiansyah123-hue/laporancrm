const norm=v=>String(v??'').trim().replace(/\s+/g,' ').toUpperCase()
const kinds=new Map([['REPEAT ORDER SALES','sales'],['CROSS SALES','sales'],['REPEAT ORDER RESELLER','reseller']])
const count=v=>/^\d+$/.test(String(v))&&Number.isSafeInteger(+v)?+v:NaN

export function omzet(row,products){
 const n=count(row.total_closing), units=count(row.total_botol)
 if(!Number.isFinite(n+units)||units<n)return 'Cek jumlah'
 if(!n)return units?'Cek closing':0
 const kind=kinds.get(norm(row.kategori))
 if(!kind)return 'Cek kategori'
 const keys=[norm(row.kode),norm(row.produk)].filter(Boolean)
 const matches=products.filter(p=>p.active&&keys.includes(norm(p.name)))
 if(matches.length!==1)return matches.length?'Produk ganda':'Cek nama produk'
 const packs=(matches[0].packages||[]).filter(p=>p.active&&p.kind===kind)
 if(!packs.length)return 'Lengkapi harga'
 if(packs.some(p=>!count(p.units)||!Number.isSafeInteger(count(p.price))||!Number.isSafeInteger(n*p.price)))return 'Cek harga'
 const min=Math.min(...packs.map(p=>+p.units)),max=Math.max(...packs.map(p=>+p.units))
 if(units<n*min||units>n*max)return 'Cek paket'
 // null menandai beberapa nominal untuk jumlah botol yang sama.
 let states=new Map([[0,0]]),budget=100000
 for(let left=n-1;left>=0;left--){
   const next=new Map()
   for(const [qty,value] of states)for(const p of packs){
     if(--budget<0)return 'Perlu rincian paket'
     const q=qty+Number(p.units)
     if(q+left*min>units||q+left*max<units)continue
     const price=value===null?null:value+Number(p.price)
     next.set(q,next.has(q)&&next.get(q)!==price?null:price)
   }
   if(!next.size)return 'Cek paket'
   states=next
 }
 return states.get(units)??'Perlu rincian paket'
}
