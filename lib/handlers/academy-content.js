// VION Academy: same-origin, read-only course and progress access.
// Full course stays disabled until private storage and rollout are verified.
// No paid entitlement or writes to existing learning progress are implemented.
export default async function handler(req, res) {
  res.setHeader('Cache-Control','private, no-store, max-age=0');
  res.setHeader('Vary','Authorization');
  if(req.method!=='GET')return res.status(405).json({error:'Method not allowed'});
  const url=(process.env.SUPABASE_URL||'').replace(/\/+$/,'');
  const key=process.env.SUPABASE_PUBLISHABLE_KEY||process.env.SUPABASE_ANON_KEY;
  const secret=process.env.SUPABASE_SERVICE_ROLE_KEY;
  const enabled=Boolean(url&&key&&secret&&process.env.VION_ACADEMY_ENABLE_SIGNED_IN_FULL==='true');
  const mode=req.query?.mode;
  if(mode==='status')return res.status(200).json({enabled});
  const token=/^Bearer\s+(\S+)$/i.exec(req.headers.authorization||'');
  if(!token)return res.status(401).json({error:'Sign in required'});
  if(!enabled)return res.status(503).json({error:'Full course not enabled'});
  try{
    const userHeaders={apikey:key,Authorization:'Bearer '+token[1]};
    const auth=await fetch(url+'/auth/v1/user',{headers:userHeaders});
    if(!auth.ok)return res.status(auth.status===401||auth.status===403?401:503).json({error:'Authentication unavailable'});
    const user=await auth.json();
    if(typeof user.id!=='string'||!user.id)return res.status(401).json({error:'Sign in required'});
    if(mode==='progress'){
      const r=await fetch(url+'/rest/v1/learning_progress?user_id=eq.'+encodeURIComponent(user.id)+'&select=state',{headers:userHeaders});
      if(!r.ok)return res.status(503).json({error:'Progress unavailable'});
      const records=await r.json();
      return res.status(200).json({state:Array.isArray(records)?records[0]?.state||null:null});
    }
    if(mode!=='content')return res.status(400).json({error:'Unknown mode'});
    const r=await fetch(url+'/storage/v1/object/authenticated/vion-academy-private/academy-course.json',{headers:{apikey:secret,Authorization:'Bearer '+secret}});
    if(!r.ok)return res.status(503).json({error:'Course unavailable'});
    const body=await r.text();
    if(Buffer.byteLength(body,'utf8')>4100000)return res.status(503).json({error:'Course file too large'});
    const content=JSON.parse(body);
    if(!Array.isArray(content.chapters)||content.chapters.flatMap(c=>c.items).length!==3000)return res.status(503).json({error:'Course invalid'});
    return res.status(200).json({userId:user.id,content});
  }catch{return res.status(503).json({error:'Academy temporarily unavailable'});}
}
