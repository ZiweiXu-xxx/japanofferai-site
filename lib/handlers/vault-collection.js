// Read-only VION VAULT collection. No minting, transfer, payment or blockchain.
export default async function handler(req,res){
  res.setHeader("Cache-Control","private, no-store, max-age=0");
  res.setHeader("Vary","Authorization");
  if(req.method!=="GET")return res.status(405).json({error:"Method not allowed"});
  const token=/^Bearer\s+(\S+)$/i.exec(req.headers.authorization||"");
  if(!token)return res.status(401).json({error:"Sign in required"});
  const url=(process.env.SUPABASE_URL||"").replace(/\/+$/,"");
  const key=process.env.SUPABASE_PUBLISHABLE_KEY||process.env.SUPABASE_ANON_KEY;
  const secret=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!url||!key||!secret)return res.status(503).json({error:"Collection unavailable"});
  try {
    const auth=await fetch(url+"/auth/v1/user",{headers:{apikey:key,Authorization:"Bearer "+token[1]}});
    if(!auth.ok)return res.status(auth.status===401||auth.status===403?401:503).json({error:"Authentication unavailable"});
    const user=await auth.json();
    if(typeof user.id!=="string"||!user.id||user.is_anonymous===true)return res.status(401).json({error:"Sign in required"});
    const q=new URLSearchParams({activated_by:"eq."+user.id,status:"eq.redeemed",edition:"eq.collector",select:"serial,edition,activated_at",order:"activated_at.desc",limit:"200"});
    const r=await fetch(url+"/rest/v1/vion_product_identity?"+q,{headers:{apikey:secret,Authorization:"Bearer "+secret}});
    if(!r.ok)return res.status(503).json({error:"Collection unavailable"});
    const rows=await r.json();
    if(!Array.isArray(rows))return res.status(503).json({error:"Collection unavailable"});
    return res.status(200).json({items:rows.map(x=>({serial:x.serial,edition:x.edition,claimedAt:x.activated_at,series:"genesis-001"})),limit:200});
  }catch{return res.status(503).json({error:"Collection temporarily unavailable"});}
}
