// Owner-only business dashboard. Server-side verified user, allowlisted data.
const OWNER="c675c693-8615-4875-887b-b410631cf7ec";
// Fixed destinations and sanitized projections: never return credentials or raw provider payloads.
const REPO="ZiweiXu-xxx/japanofferai-site",TEAM="team_X0exN9CuAWsnP9B69OLqqT4k",PROJECT="prj_L0oYp7LcDsUKJdFJGcG4BsDvi6J7";
async function provider(url,key,project){
  try{const r=await fetch(url,{headers:{"Accept":"application/json",...(key?{"Authorization":"Bearer "+key}:{}),"User-Agent":"VION-Control"},signal:AbortSignal.timeout(8000),redirect:"error"});if(!r.ok)return {state:"unavailable",http:r.status};return {state:"connected",...project(await r.json())}}catch{return {state:"unavailable"}}
}
async function infrastructure(){
  const runpod=process.env.RUNPOD_API_KEY,vercel=process.env.VERCEL_TOKEN;
  const [git,deploy,pods]=await Promise.all([
    provider("https://api.github.com/repos/"+REPO+"/commits?sha=main&per_page=8",process.env.VION_GITHUB_READ_TOKEN,d=>({rows:d.map(x=>({sha:x.sha?.slice(0,10),message:String(x.commit?.message||"").split("\n")[0].slice(0,180),date:x.commit?.committer?.date}))})),
    vercel?provider("https://api.vercel.com/v6/deployments?"+new URLSearchParams({teamId:TEAM,projectId:PROJECT,limit:"10"}),vercel,d=>({rows:(d.deployments||[]).map(x=>({id:x.uid||x.id,state:x.readyState||x.state,target:x.target||"preview",created:x.created,sha:x.meta?.githubCommitSha?.slice(0,10)}))})):Promise.resolve({state:"unconfigured"}),
    runpod?provider("https://rest.runpod.io/v1/pods",runpod,d=>({rows:(Array.isArray(d)?d:d.pods||[]).map(x=>({id:x.id,name:x.name,status:x.desiredStatus||x.status,gpu:x.gpu?.displayName||x.gpu?.id||x.gpuTypeId||"",count:x.gpuCount||x.gpu?.count||null,cost:x.costPerHr??x.cost??null})).slice(0,100)})):Promise.resolve({state:"unconfigured"})
  ]);return {database:true,runpod:!!runpod,vercel:!!vercel,git,deploy,pods,checked_at:new Date().toISOString()}
}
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
if(!["GET","POST"].includes(req.method))return res.status(405).json({error:"Method not allowed"});
const token=/^Bearer\s+(\S+)$/i.exec(req.headers.authorization||"");if(!token)return res.status(401).json({error:"Sign in required"});
const url=(process.env.SUPABASE_URL||"").replace(/\/+$/,""),key=process.env.SUPABASE_PUBLISHABLE_KEY||process.env.SUPABASE_ANON_KEY,secret=process.env.SUPABASE_SERVICE_ROLE_KEY;
if(!url||!key||!secret)return res.status(503).json({error:"Admin unavailable"});
try{
const a=await fetch(url+"/auth/v1/user",{headers:{apikey:key,Authorization:"Bearer "+token[1]}});
if(!a.ok)return res.status(401).json({error:"Sign in required"});
const user=await a.json();if(user.id!==OWNER||user.is_anonymous===true)return res.status(403).json({error:"Owner only"});
const h={apikey:secret,Authorization:"Bearer "+secret,"Content-Type":"application/json"};
const mode=typeof req.query.mode==="string"?req.query.mode:"overview";
if(req.method==="POST"){
let b=req.body;if(typeof b==="string"){try{b=JSON.parse(b)}catch{return res.status(400).json({error:"Invalid JSON"})}}
const uuid=s=>typeof s==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(s);
let rpc,payload;
if(mode==="job-action"&&b&&uuid(b.id)&&["jobs","platform_items"].includes(b.table)&&typeof b.active==="boolean"){
rpc="vion_admin_change_job";payload={p_table:b.table,p_id:b.id,p_active:b.active,p_actor:user.id};
}else if(mode==="member-action"&&b&&uuid(b.user_id)&&typeof b.revoke==="boolean"&&(b.revoke||Number.isInteger(b.days)&&b.days>=1&&b.days<=365)){
rpc="vion_admin_manual_member";payload={p_user:b.user_id,p_days:b.revoke?null:b.days,p_revoke:b.revoke,p_actor:user.id};
}else return res.status(400).json({error:"Invalid action"});
const r=await fetch(url+"/rest/v1/rpc/"+rpc,{method:"POST",headers:h,body:JSON.stringify(payload)});if(!r.ok)return res.status(409).json({error:"Action rejected; check record state or payment source."});return res.status(200).json(await r.json());
}
const page=Math.min(10000,Math.max(1,parseInt(req.query.page,10)||1)),size=50;
if(mode==="infrastructure"){return res.status(200).json(await infrastructure())}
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