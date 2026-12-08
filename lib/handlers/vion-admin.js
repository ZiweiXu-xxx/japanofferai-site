// Owner-only business dashboard. Server-side verified user, allowlisted data.
const OWNER="c675c693-8615-4875-887b-b410631cf7ec";
const datasets={
members:["vion_memberships","user_id,plan,starts_at,expires_at,revoked_at,source","created_at.desc"],
orders:["orders","id,user_id,product,amount_gbp,status,created_at","created_at.desc"],
collectibles:["vion_product_identity","serial,edition,status,activated_by,activated_at,created_at","created_at.desc"],
jobs:["jobs","id,title,company,country,city,is_active,created_at,source_name","created_at.desc"],
imported:["platform_items","id,title,company_name,market,item_type,is_active,is_verified,imported_at","created_at.desc"],
rights:["vion_academy_entitlements","user_id,course_id,granted_at,expires_at,revoked_at","granted_at.desc"]
};
export default async function handler(req,res){
res.setHeader("Cache-Control","private, no-store, max-age=0");res.setHeader("Vary","Authorization");
if(req.method!=="GET")return res.status(405).json({error:"Method not allowed"});
const token=/^Bearer\s+(\S+)$/i.exec(req.headers.authorization||"");if(!token)return res.status(401).json({error:"Sign in required"});
const url=(process.env.SUPABASE_URL||"").replace(/\/+$/,""),key=process.env.SUPABASE_PUBLISHABLE_KEY||process.env.SUPABASE_ANON_KEY,secret=process.env.SUPABASE_SERVICE_ROLE_KEY;
if(!url||!key||!secret)return res.status(503).json({error:"Admin unavailable"});
try{
const a=await fetch(url+"/auth/v1/user",{headers:{apikey:key,Authorization:"Bearer "+token[1]}});
if(!a.ok)return res.status(401).json({error:"Sign in required"});
const user=await a.json();if(user.id!==OWNER||user.is_anonymous===true)return res.status(403).json({error:"Owner only"});
const h={apikey:secret,Authorization:"Bearer "+secret,"Content-Type":"application/json"};
const mode=typeof req.query.mode==="string"?req.query.mode:"overview";
const page=Math.min(10000,Math.max(1,parseInt(req.query.page,10)||1)),size=50;
if(mode==="overview"){const r=await fetch(url+"/rest/v1/rpc/vion_admin_overview",{method:"POST",headers:h,body:"{}"});if(!r.ok)throw Error();return res.status(200).json(await r.json())}
if(mode==="users"){
const r=await fetch(url+"/auth/v1/admin/users?page="+page+"&per_page="+size,{headers:h});
if(!r.ok)throw Error();const d=await r.json();return res.status(200).json({rows:(d.users||[]).map(u=>({id:u.id,email:u.email||"",created_at:u.created_at,confirmed:!!u.email_confirmed_at,last_sign_in_at:u.last_sign_in_at})),page});
}
if(!Object.hasOwn(datasets,mode))return res.status(400).json({error:"Unknown view"});
const [table,select,order]=datasets[mode],q=new URLSearchParams({select,order,limit:String(size),offset:String((page-1)*size)});
const r=await fetch(url+"/rest/v1/"+table+"?"+q,{headers:h});if(!r.ok)throw Error();return res.status(200).json({rows:await r.json(),page});
}catch{return res.status(503).json({error:"Management data temporarily unavailable"})}
}