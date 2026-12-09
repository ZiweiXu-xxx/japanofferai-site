import {OWNER,hasCourseAccess} from "./course-access.js";
const fields="id,xhs_uid,status,created_at,trial_until,reviewed_at,review_note,verified_order_no";
const uuid=x=>typeof x==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const uidValue=x=>typeof x==="string"?x.trim().toLowerCase():"";
export default async function handler(req,res){
 res.setHeader("Cache-Control","private, no-store, max-age=0");res.setHeader("Vary","Authorization");
 const mode=req.query?.mode,token=/^Bearer\s+(\S+)$/i.exec(req.headers.authorization||"");
 if(!token)return res.status(401).json({error:"请先登录账号"});
 const url=(process.env.SUPABASE_URL||"").replace(/\/+$/,""),key=process.env.SUPABASE_PUBLISHABLE_KEY||process.env.SUPABASE_ANON_KEY,secret=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key||!secret)return res.status(503).json({error:"课程领取服务暂不可用"});
 const rest=url+"/rest/v1/",h={apikey:secret,Authorization:"Bearer "+secret,"Content-Type":"application/json"};
 async function get(table,q){const r=await fetch(rest+table+"?"+new URLSearchParams(q),{headers:h});if(!r.ok)throw Error("Database read failed");const d=await r.json();if(!Array.isArray(d))throw Error("Unexpected response");return d}
 async function mine(id){return (await get("vion_uid_claims",{select:fields,user_id:"eq."+id,limit:"1"}))[0]||null}
 try{
 const a=await fetch(url+"/auth/v1/user",{headers:{apikey:key,Authorization:"Bearer "+token[1]}});if(!a.ok)return res.status(401).json({error:"请重新登录"});
 const u=await a.json();if(!uuid(u.id)||u.is_anonymous===true)return res.status(401).json({error:"请登录正式账户"});
 if(mode==="mine"&&req.method==="GET")return res.status(200).json({claim:await mine(u.id),active:await hasCourseAccess(rest,h,u.id)});
 let b=req.body;if(typeof b==="string"){try{b=JSON.parse(b)}catch{return res.status(400).json({error:"请求格式错误"})}}
 if(mode==="submit"&&req.method==="POST"){
 const uid=uidValue(b?.uid);
 if(!/^[a-z0-9_-]{3,64}$/.test(uid)||b?.confirm!==true)return res.status(400).json({error:"请输入正确的小红书UID（非昵称），并确认购买声明"});
 const existing=await mine(u.id);if(existing)return res.status(200).json({claim:existing,reused:true});
 if(await hasCourseAccess(rest,h,u.id))return res.status(409).json({error:"当前账号已有课程权限，无需再次领取"});
 const r=await fetch(rest+"vion_uid_claims?select="+fields,{method:"POST",headers:{...h,Prefer:"return=representation"},body:JSON.stringify({user_id:u.id,xhs_uid:uid})});
 if(r.status===409){const again=await mine(u.id);if(again)return res.status(200).json({claim:again,reused:true});return res.status(409).json({error:"此UID已申请过。请通过原订单联系商家核实归属。"})}
 if(!r.ok)throw Error("Insert failed");const rows=await r.json();return res.status(200).json({claim:rows[0]});
 }
 if(u.id!==OWNER)return res.status(403).json({error:"仅管理员可操作"});
 if(mode==="list"&&req.method==="GET"){
 const page=Math.min(10000,Math.max(1,parseInt(req.query.page,10)||1)),q={select:fields+",user_id",order:"created_at.desc",limit:"30",offset:String((page-1)*30)};
 if(["pending","approved","rejected","revoked"].includes(req.query.status))q.status="eq."+req.query.status;
 const uid=uidValue(req.query.uid);if(uid){if(!/^[a-z0-9_-]{3,64}$/.test(uid))return res.status(400).json({error:"UID格式错误"});q.xhs_uid="eq."+uid}
 return res.status(200).json({rows:await get("vion_uid_claims",q),page});
 }
 if(mode==="review"&&req.method==="POST"&&uuid(b?.id)&&["approved","rejected","revoked"].includes(b?.status)){
 const status=b.status,note=typeof b.note==="string"?b.note.trim().slice(0,500):"",order=typeof b.order_no==="string"?b.order_no.trim().toUpperCase():"";
 if(status==="approved"&&(b.verified!==true||! /^[A-Z0-9-]{8,64}$/.test(order)))return res.status(400).json({error:"请核实已付款订单、商品、UID及买家归属，并填写真实订单号"});
 if(status!=="approved"&&!note)return res.status(400).json({error:"请填写原因"});
 if(status==="approved"){
 const legacy=await get("vion_order_claims",{select:"id",order_no:"eq."+order,status:"eq.approved",limit:"1"});
 if(legacy.length)return res.status(409).json({error:"此订单已在历史截图系统授权，请勿重复批准"});
 }
 const q=new URLSearchParams({id:"eq."+b.id,status:status==="revoked"?"eq.approved":"eq.pending",user_id:"not.is.null",select:fields});
 const r=await fetch(rest+"vion_uid_claims?"+q,{method:"PATCH",headers:{...h,Prefer:"return=representation"},body:JSON.stringify({status,reviewed_at:new Date().toISOString(),review_note:note,...(status==="approved"?{verified_order_no:order}:{})})});
 if(r.status===409)return res.status(409).json({error:"订单号已绑定其他领取记录"});
 if(!r.ok)throw Error("Review failed");const rows=await r.json();if(rows.length!==1)return res.status(409).json({error:"记录状态已变化，请刷新"});
 return res.status(200).json({claim:rows[0]});
 }
 return res.status(400).json({error:"不支持的操作"});
 }catch(e){console.warn("uid-claims request failed",e?.message||"unknown");return res.status(503).json({error:"领取服务暂不可用，请刷新记录后重试"})}
}
