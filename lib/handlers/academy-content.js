import {hasCourseAccess} from "./course-access.js";
// VION Academy: authenticated course delivery and revision-checked progress.
// Legacy learning_progress is read-only here. Course/identity tables are server-only.
const COURSE='english-3000-v1';
// Same verified owner identity used by the founder console.
const OWNER='c675c693-8615-4875-887b-b410631cf7ec';
const idOk=k=>/^\d{4}$/.test(k)&&+k>=1&&+k<=3000;
function validDate(k){if(!/^\d{4}-\d{2}-\d{2}$/.test(k)||k<'2020-01-01'||k>new Date(Date.now()+2*86400000).toISOString().slice(0,10))return false;const d=new Date(k+'T00:00:00Z');return Number.isFinite(+d)&&d.toISOString().slice(0,10)===k;}
function validState(s){
  if(!s||typeof s!=='object'||Array.isArray(s)||JSON.stringify(s).length>400000)return false;
  if(!Number.isInteger(s.day)||s.day<1||s.day>150||!(s.last===null||idOk(s.last)))return false;
  for(const n of ['mastered','bookmarks']){
    const m=s[n];if(!m||typeof m!=='object'||Array.isArray(m)||Object.keys(m).length>3000||Object.entries(m).some(([k,v])=>!idOk(k)||v!==true))return false;
  }
  const m=s.review;if(!m||typeof m!=='object'||Array.isArray(m)||Object.keys(m).length>3000)return false;
  if(Object.entries(m).some(([k,v])=>!idOk(k)||!v||!Number.isFinite(v.due)||v.due<0||!Number.isInteger(v.step)||v.step<0||v.step>4))return false;
  if(s.activity!==undefined){const ac=s.activity;if(!ac||typeof ac!=='object'||Array.isArray(ac)||Object.keys(ac).length>3660||Object.entries(ac).some(([k,v])=>!validDate(k)||v!==true))return false;}
  return Object.keys(s).every(k=>['day','last','mastered','bookmarks','review','activity'].includes(k));
}
export default async function handler(req,res){
  res.setHeader('Cache-Control','private, no-store, max-age=0');
  res.setHeader('Vary','Authorization');
  const mode=req.query?.mode;
  if(req.method!=='GET'&&!(req.method==='POST'&&mode==='sync'))return res.status(405).json({error:'Method not allowed'});
  const url=(process.env.SUPABASE_URL||'').replace(/\/+$/,'');
  const key=process.env.SUPABASE_PUBLISHABLE_KEY||process.env.SUPABASE_ANON_KEY;
  const secret=process.env.SUPABASE_SERVICE_ROLE_KEY;
  // Full access in preview is a deliberate test-only mode; production requires
  // an explicit enable flag and a non-revoked entitlement unless owner opts
  // into a signed-in free rollout via the separate production flag.
  const preview=process.env.VERCEL_ENV==='preview';
  const enabled=Boolean(url&&key&&secret&&(preview||process.env.VION_ACADEMY_ENABLE_SIGNED_IN_FULL==='true'||process.env.VION_ACADEMY_ENABLE_ENTITLED_FULL==='true'));
  if(mode==='status'&&req.method==='GET')return res.status(200).json({enabled});
  const token=/^Bearer\s+(\S+)$/i.exec(req.headers.authorization||'');
  if(!token)return res.status(401).json({error:'Sign in required'});
  if(!enabled)return res.status(503).json({error:'Full course not enabled'});
  try{
    const userHeaders={apikey:key,Authorization:'Bearer '+token[1]};
    const auth=await fetch(url+'/auth/v1/user',{headers:userHeaders});
    if(!auth.ok)return res.status(auth.status===401||auth.status===403?401:503).json({error:'Authentication unavailable'});
    const user=await auth.json();
    if(typeof user.id!=='string'||!user.id||user.is_anonymous===true)return res.status(401).json({error:'Sign in required'});
    const serverHeaders={apikey:secret,Authorization:'Bearer '+secret,'Content-Type':'application/json'};
    const rest=url+'/rest/v1/';
    const own='user_id=eq.'+encodeURIComponent(user.id);
    if(!await hasCourseAccess(rest,serverHeaders,user.id))return res.status(403).json({error:'Course entitlement or active Pro membership required'});
    if(mode==='progress'){
      const r=await fetch(rest+'learning_progress?'+own+'&select=state',{headers:userHeaders});
      if(!r.ok)return res.status(503).json({error:'Legacy progress unavailable'});
      const records=await r.json();
      return res.status(200).json({userId:user.id,state:Array.isArray(records)?records[0]?.state||null:null});
    }
    if(mode==='sync'&&req.method==='GET'){
      const r=await fetch(rest+'vion_academy_progress?'+own+'&select=state,revision,updated_at',{headers:serverHeaders});
      if(!r.ok)return res.status(503).json({error:'Cloud progress unavailable'});
      const rows=await r.json();return res.status(200).json({userId:user.id,record:rows[0]||null});
    }
    if(mode==='sync'&&req.method==='POST'){
      let b=req.body;if(typeof b==='string'){try{b=JSON.parse(b)}catch{return res.status(400).json({error:'Invalid JSON'})}}
      if(!b||b.userId!==user.id||!Number.isInteger(b.revision)||b.revision<0||b.revision>=2147483646||!validState(b.state))return res.status(400).json({error:'Invalid progress'});
      // Preserve check-in history even when an older browser tab writes a state without activity.
      if(b.revision){const prev=await fetch(rest+'vion_academy_progress?'+own+'&revision=eq.'+b.revision+'&select=state',{headers:serverHeaders});if(!prev.ok)return res.status(503).json({error:'Cloud save unavailable'});const old=await prev.json();if(!Array.isArray(old)||old.length!==1)return res.status(409).json({error:'Progress changed on another device'});const activity={...(old[0].state?.activity||{}),...(b.state.activity||{})};b.state.activity=Object.fromEntries(Object.entries(activity).filter(([k,v])=>validDate(k)&&v===true).sort(([x],[y])=>x.localeCompare(y)).slice(-3660));}
      const update={state:b.state,revision:b.revision+1,updated_at:new Date().toISOString()};
      const r=await fetch(rest+'vion_academy_progress'+(b.revision?'?'+own+'&revision=eq.'+b.revision:''),{method:b.revision?'PATCH':'POST',headers:{...serverHeaders,Prefer:'return=representation'},body:JSON.stringify(b.revision?update:{user_id:user.id,...update})});
      if(r.status===409)return res.status(409).json({error:'Progress changed on another device'});
      if(!r.ok)return res.status(503).json({error:'Cloud save unavailable'});
      const rows=await r.json();if(!Array.isArray(rows)||rows.length!==1)return res.status(409).json({error:'Progress changed on another device'});
      return res.status(200).json({userId:user.id,revision:rows[0].revision,updatedAt:rows[0].updated_at});
    }
    if(mode!=='content')return res.status(400).json({error:'Unknown mode'});
    const r=await fetch(rest+'vion_academy_content?course_id=eq.'+COURSE+'&select=chunk_id,payload&limit=200',{headers:serverHeaders});
    if(!r.ok)return res.status(503).json({error:'Course unavailable'});
    const chunks=await r.json();if(!Array.isArray(chunks)||chunks.length!==154)return res.status(503).json({error:'Course incomplete'});
    const by=new Map(chunks.map(x=>[x.chunk_id,x.payload])), manifest=by.get('manifest');
    const items=Array.from({length:150},(_,i)=>by.get('day-'+String(i+1).padStart(3,'0'))).flat();
    if(!Array.isArray(manifest?.chapters)||items.length!==3000||items.some((x,i)=>x?.id!==String(i+1).padStart(4,'0')))return res.status(503).json({error:'Course invalid'});
    const content={meta:manifest.meta,chapters:manifest.chapters.map(c=>({...c,items:items.slice(Number(c.start)-1,Number(c.end))})),vocab_index:by.get('vocab'),pattern_index:by.get('patterns'),grammar_index:by.get('grammar')};
    if(content.chapters.flatMap(c=>c.items).length!==3000||!Array.isArray(content.vocab_index)||!Array.isArray(content.pattern_index)||!Array.isArray(content.grammar_index)||Buffer.byteLength(JSON.stringify(content),'utf8')>4100000)return res.status(503).json({error:'Course invalid'});
    return res.status(200).json({userId:user.id,content});
  }catch{return res.status(503).json({error:'Academy temporarily unavailable'});}
}
