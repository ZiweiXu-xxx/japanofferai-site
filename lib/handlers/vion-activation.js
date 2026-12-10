import {randomBytes,randomUUID,createHash} from "node:crypto";
import {OWNER,hasCourseAccess,hasOrderAccess} from "./course-access.js";
const hash=c=>createHash("sha256").update(c,"utf8").digest("hex");
const uuid=x=>typeof x==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const cols="id,code_hint,batch_id,label,access_days,created_at,redeemed_by,redeemed_at,access_expires_at,revoked_at";
const validPath=(p,type)=>typeof p==="string"&&new RegExp("^[0-9]{3,6}/[a-zA-Z0-9_-]+\\."+ (type==="video"?"mp4":"(png|jpg|webp)")+"$").test(p);
export default async function handler(req,res){
 res.setHeader("Cache-Control","private, no-store, max-age=0");res.setHeader("Vary","Authorization");
 const mode=req.query?.mode;
 if(!["GET","POST"].includes(req.method))return res.status(405).json({error:"请求方式错误"});
 const url=(process.env.SUPABASE_URL||"").replace(/\/+$/,""),key=process.env.SUPABASE_PUBLISHABLE_KEY||process.env.SUPABASE_ANON_KEY,secret=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key||!secret)return res.status(503).json({error:"服务暂不可用"});
 const rest=url+"/rest/v1/",h={apikey:secret,Authorization:"Bearer "+secret,"Content-Type":"application/json"};
 const token=/^Bearer\s+(\S+)$/i.exec(req.headers.authorization||"");
 async function verified(){
  if(!token)return null;
  const a=await fetch(url+"/auth/v1/user",{headers:{apikey:key,Authorization:"Bearer "+token[1]}});
  if(!a.ok)return null;const u=await a.json();return uuid(u.id)&&u.is_anonymous!==true?u:null;
 }
 try{
  if((mode==="cover"||mode==="video")&&req.method==="GET"){
   const id=req.query.id;if(typeof id!=="string"||!/^\d{3,6}$/.test(id))return res.status(400).json({error:"课程编号错误"});
   // Only Class 001 is a free video preview. Every other video requires account rights.
   if(mode==="video"&&id!=="001"){const u=await verified();if(!u)return res.status(401).json({error:"请先登录账号"});if(!await hasCourseAccess(rest,h,u.id)&&!(id==="002"&&await hasOrderAccess(rest,h,u.id,true)))return res.status(403).json({error:"请先领取课程、兑换激活码或开通有效会员"});}
   const field=mode==="cover"?"cover_path":"video_path",q=new URLSearchParams({id:"eq."+id,select:field,published_at:"lte."+new Date().toISOString(),limit:"1"});
   const r=await fetch(rest+"vion_video_courses?"+q,{headers:h});if(!r.ok)throw Error();const rows=await r.json(),path=rows[0]?.[field];
   if(!validPath(path,mode))return res.status(404).json({error:"课程资源尚未发布"});
   const s=await fetch(url+"/storage/v1/object/sign/vion-class-media/"+path.split("/").map(encodeURIComponent).join("/"),{method:"POST",headers:h,body:JSON.stringify({expiresIn:mode==="video"?1800:3600})});
   if(!s.ok)throw Error();const data=await s.json(),signed=data.signedURL||data.signedUrl;
   if(typeof signed!=="string"||!signed.startsWith("/object/sign/vion-class-media/"))throw Error("Invalid signed URL");
   const signedUrl=url+"/storage/v1"+signed;
   if(mode==="cover"){res.setHeader("Location",signedUrl);return res.status(302).end()}
   return res.status(200).json({url:signedUrl,expiresIn:1800});
  }
  const u=await verified();if(!u)return res.status(401).json({error:"请先登录账号"});
  if(mode==="status"&&req.method==="GET")return res.status(200).json({active:await hasCourseAccess(rest,h,u.id)});
  if(mode==="membership"&&req.method==="GET"){
   const q=new URLSearchParams({user_id:"eq."+u.id,plan:"eq.pro",select:"plan,starts_at,expires_at,revoked_at"});
   const r=await fetch(rest+"vion_memberships?"+q,{headers:h});
   if(!r.ok)throw Error("Membership unavailable");
   const rows=await r.json();if(!Array.isArray(rows))throw Error("Membership unavailable");
   const now=Date.now(),active=rows.some(x=>x.plan==="pro"&&!x.revoked_at&&Date.parse(x.starts_at)<=now&&(!x.expires_at||Date.parse(x.expires_at)>now));
   return res.status(200).json({plan:active?"pro":"free"});
  }
  let b=req.body;if(typeof b==="string"){try{b=JSON.parse(b)}catch{return res.status(400).json({error:"请求格式错误"})}}
  if(mode==="redeem"&&req.method==="POST"){
   const code=typeof b?.code==="string"?b.code.trim().toUpperCase():"";
   if(!/^VION-CLASS-[0-9A-F]{32}$/.test(code))return res.status(400).json({error:"激活码格式不正确"});
   const r=await fetch(rest+"rpc/vion_redeem_course_code",{method:"POST",headers:h,body:JSON.stringify({p_hash:hash(code),p_user:u.id})});if(!r.ok)throw Error();
   const d=await r.json();if(d.status==="activated"||d.status==="already_activated")return res.status(200).json(d);
   return res.status(d.status==="rate_limited"?429:409).json({error:d.status==="rate_limited"?"尝试次数过多，请5分钟后再试。":"激活码无效、已使用、已到期或已撤销。"});
  }
  if(u.id!==OWNER)return res.status(403).json({error:"仅管理员可操作"});
  if(mode==="list"&&req.method==="GET"){
   const page=Math.min(10000,Math.max(1,parseInt(req.query.page,10)||1)),q=new URLSearchParams({select:cols,order:"created_at.desc,id.desc",limit:"50",offset:String((page-1)*50)});
   if(uuid(req.query.batch))q.set("batch_id","eq."+req.query.batch);
   if(typeof req.query.hint==="string"&&/^[A-F0-9]{8}$/.test(req.query.hint.toUpperCase()))q.set("code_hint","eq."+req.query.hint.toUpperCase());
   const r=await fetch(rest+"vion_course_codes?"+q,{headers:h});if(!r.ok)throw Error();return res.status(200).json({rows:await r.json(),page});
  }
  if(mode==="generate"&&req.method==="POST"){
   const count=b?.count,days=b?.days,label=typeof b?.label==="string"?b.label.trim():"";
   if(!Number.isInteger(count)||count<1||count>1000||!(days===null||Number.isInteger(days)&&days>=1&&days<=3650)||!label||label.length>100)return res.status(400).json({error:"数量、有效期或批次名称错误"});
   const batch=randomUUID(),codes=Array.from({length:count},()=> "VION-CLASS-"+randomBytes(16).toString("hex").toUpperCase());
   const rows=codes.map(code=>({code_hash:hash(code),code_hint:code.slice(-8),batch_id:batch,label,access_days:days,created_by:u.id}));
   const r=await fetch(rest+"vion_course_codes",{method:"POST",headers:{...h,Prefer:"return=minimal"},body:JSON.stringify(rows)});if(!r.ok)throw Error();
   return res.status(200).json({batch,codes,days,label});
  }
  if(mode==="revoke"&&req.method==="POST"&&uuid(b?.id)){
   const q=new URLSearchParams({id:"eq."+b.id,revoked_at:"is.null",select:"id"});
   const r=await fetch(rest+"vion_course_codes?"+q,{method:"PATCH",headers:{...h,Prefer:"return=representation"},body:JSON.stringify({revoked_at:new Date().toISOString()})});
   if(!r.ok)throw Error();const rows=await r.json();if(rows.length!==1)return res.status(409).json({error:"记录不存在或已撤销"});return res.status(200).json({ok:true});
  }
  return res.status(400).json({error:"不支持的操作"});
 }catch{return res.status(503).json({error:"激活服务暂不可用，请稍后重试"})}
}
