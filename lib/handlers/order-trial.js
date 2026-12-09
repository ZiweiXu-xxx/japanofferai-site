import {OWNER,hasCourseAccess} from "./course-access.js";
const fields="id,order_no,status,created_at,trial_until,reviewed_at,review_note";
const uuid=x=>typeof x==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const orderValue=x=>typeof x==="string"?x.trim().toUpperCase():"";
const valid=x=>/^[A-Z0-9-]{8,64}$/.test(x)&&/[0-9]/.test(x);
export default async function handler(req,res){
 res.setHeader("Cache-Control","private, no-store, max-age=0");res.setHeader("Vary","Authorization");
 const mode=req.query?.mode,token=/^Bearer\s+(\S+)$/i.exec(req.headers.authorization||"");
 if(!token)return res.status(401).json({error:"请先登录账号"});
 const url=(process.env.SUPABASE_URL||"").replace(/\/+$/,""),key=process.env.SUPABASE_PUBLISHABLE_KEY||process.env.SUPABASE_ANON_KEY,secret=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key||!secret)return res.status(503).json({error:"课程领取服务暂不可用"});
 const rest=url+"/rest/v1/",h={apikey:secret,Authorization:"Bearer "+secret,"Content-Type":"application/json"};
 async function get(table,q){const r=await fetch(rest+table+"?"+new URLSearchParams(q),{headers:h});if(!r.ok)throw Error("Database read failed");const d=await r.json();if(!Array.isArray(d))throw Error("Unexpected response");return d}
 async function mine(id){return (await get("vion_order_claims",{select:fields,user_id:"eq."+id,trial_until:"not.is.null",limit:"1"}))[0]||null}
 try{
 const a=await fetch(url+"/auth/v1/user",{headers:{apikey:key,Authorization:"Bearer "+token[1]}});if(!a.ok)return res.status(401).json({error:"请重新登录"});
 const u=await a.json();if(!uuid(u.id)||u.is_anonymous===true)return res.status(401).json({error:"请登录正式账户"});
 if(mode==="mine"&&req.method==="GET")return res.status(200).json({claim:await mine(u.id),active:await hasCourseAccess(rest,h,u.id)});
 let b=req.body;if(typeof b==="string"){try{b=JSON.parse(b)}catch{return res.status(400).json({error:"请求格式错误"})}}
 if(mode==="submit"&&req.method==="POST"){
 const order=orderValue(b?.order_no);
 if(!valid(order)||b?.confirm!==true)return res.status(400).json({error:"请输入完整小红书订单编号，并确认购买声明"});
 const existing=await mine(u.id);if(existing)return res.status(200).json({claim:existing,reused:true});
 if(await hasCourseAccess(rest,h,u.id))return res.status(409).json({error:"当前账号已有课程权限，无需再次领取"});
 const r=await fetch(rest+"rpc/vion_start_order_trial",{method:"POST",headers:h,body:JSON.stringify({p_user:u.id,p_order:order})});
 if(!r.ok)throw Error("Trial submission failed");const d=await r.json();
 if(d.status==="created"||d.status==="existing")return res.status(200).json({claim:await mine(u.id),reused:d.status==="existing"});
 const errors={duplicate:"此订单已提交过。请通过原订单联系商家核实归属。",previous_trial:"当前账户已领取过临时权限，请联系商家核实。",different_pending:"已有其他待审核订单，请通过原订单联系商家。",already_active:"当前账户已有完整课程权益。",invalid:"订单编号格式错误"};
 return res.status(d.status==="invalid"?400:409).json({error:errors[d.status]||"暂时无法领取，请联系商家"});
 }
 if(u.id!==OWNER)return res.status(403).json({error:"仅管理员可操作"});
 if(mode==="list"&&req.method==="GET"){
 const page=Math.min(10000,Math.max(1,parseInt(req.query.page,10)||1)),q={select:fields+",user_id",trial_until:"not.is.null",order:"created_at.desc",limit:"30",offset:String((page-1)*30)};
 if(["pending","approved","rejected","revoked"].includes(req.query.status))q.status="eq."+req.query.status;
 const order=orderValue(req.query.order_no);if(order){if(!valid(order))return res.status(400).json({error:"订单编号格式错误"});q.order_no="eq."+order}
 return res.status(200).json({rows:await get("vion_order_claims",q),page});
 }
 if(mode==="review"&&req.method==="POST"&&uuid(b?.id)&&["approved","rejected","revoked"].includes(b?.status)){
 const status=b.status,note=typeof b.note==="string"?b.note.trim().slice(0,500):"";
 if(status==="approved"&&b.verified!==true)return res.status(400).json({error:"请先核实真实付款、课程商品及买家归属"});
 if(status!=="approved"&&!note)return res.status(400).json({error:"请填写原因"});
 const q=new URLSearchParams({id:"eq."+b.id,trial_until:"not.is.null",status:status==="revoked"?"eq.approved":"eq.pending",user_id:"not.is.null",select:fields});
 const r=await fetch(rest+"vion_order_claims?"+q,{method:"PATCH",headers:{...h,Prefer:"return=representation"},body:JSON.stringify({status,reviewed_at:new Date().toISOString(),review_note:note,image_data:null})});
 if(r.status===409)return res.status(409).json({error:"订单编号已绑定其他记录"});
 if(!r.ok)throw Error("Review failed");const rows=await r.json();if(rows.length!==1)return res.status(409).json({error:"记录状态已变化，请刷新"});
 return res.status(200).json({claim:rows[0]});
 }
 return res.status(400).json({error:"不支持的操作"});
 }catch(e){console.warn("order-trial request failed",e?.message||"unknown");return res.status(503).json({error:"领取服务暂不可用，请刷新记录后重试"})}
}
