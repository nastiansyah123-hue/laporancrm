export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store')
 const fail=status=>res.status(status).json({error:status})
 if(req.method!=='POST')return fail(405)
 const token=req.headers.authorization?.match(/^Bearer ([^\s]+)$/)?.[1]
 if(!token)return fail(401)
 const h=req.body?.h
 if(typeof h!=='string'||!/^\d{4}-\d\d-\d\d$/.test(h)||!Number.isFinite(Date.parse(h))||new Date(h).toISOString().slice(0,10)!==h)return fail(400)
 const {VITE_SUPABASE_URL:url,VITE_SUPABASE_ANON_KEY:anon,CRM_ORDER_SERVICE_ROLE_KEY:key}=process.env
 if(!url||!anon)return fail(503)
 try{
  const headers={apikey:anon,Authorization:'Bearer '+token}
  const auth=await fetch(url+'/auth/v1/user',{headers,redirect:'error'})
  if(!auth.ok)return fail(401)
  const {id}=await auth.json()
  if(!id)return fail(401)
  const profile=await fetch(url+'/rest/v1/crm_profiles?select=role,status&id=eq.'+encodeURIComponent(id),{headers,redirect:'error'})
  if(!profile.ok)return fail(403)
  const [p]=await profile.json()
  if(p?.status!=='active'||!['admin','spv'].includes(p.role))return fail(403)
  if(!key)return fail(503)
  const oo=req.body.action==='oo'||req.body.action==='publish'
  const save=req.body.action==='publish'
  const draft=save?req.body.draft:null
  if(save&&(!Number.isInteger(draft?.versi)||!Array.isArray(draft?.aturan)||!draft.aturan.length||draft.aturan.length>1000))return fail(400)
  const source=await fetch('https://lqpcnzdssvvcayqvdjxs.supabase.co/rest/v1/rpc/'+(oo?'br_master_oo':'br_live_admin'),{
   method:'POST',redirect:'error',headers:{apikey:key,'Content-Type':'application/json',...(!key.startsWith('sb_secret_')?{Authorization:'Bearer '+key}:{})},
   body:JSON.stringify(oo?{h,operator_id:id,draft}:{h,operator_id:id,aturan:null})
  })
  if(oo){
   const data=await source.json()
   if(!source.ok)return fail(data.message==='conflict'?409:data.code==='PGRST202'?424:source.status===400?400:502)
   return res.json(data)
  }
  if(!source.ok)return fail(502)
  const {agents,rows,log}=await source.json()
  return res.json({agents:agents.map(({id,nama,aktif})=>({id,nama,aktif})),
   rows:rows.map(({id,cs,produk,kendala,agent})=>({id,cs,produk,kendala,agent})),
   log:log.map(({pesanan,cs,produk,agent,diambil})=>({pesanan,cs,produk,agent,diambil}))})
 }catch{return fail(502)}
}
