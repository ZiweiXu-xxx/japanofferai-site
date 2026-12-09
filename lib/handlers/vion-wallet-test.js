// Sandbox only. Never grants live membership. All amount and identity data originates server-side.
const OWNER="c675c693-8615-4875-887b-b410631cf7ec";
const AMOUNT=20900, PRODUCT="prod_VmIbSKf7vtVS4P", ORIGIN="https://www.japanofferai.com";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function config(){const key=process.env.VION_WALLET_TEST_STRIPE_KEY||"",url=(process.env.SUPABASE_URL||"").replace(/\/+$/,""),service=process.env.SUPABASE_SERVICE_ROLE_KEY,anon=process.env.SUPABASE_PUBLISHABLE_KEY||process.env.SUPABASE_LEGACY_SERVICE_ROLE_KEY;return {key,url,service,anon,ready:/^(sk|rk)_test_/.test(key)&&!!url&&!!service&&!!anon}}
async function json(url,opts){const r=await fetch(url,{...opts,redirect:"error",signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error("upstream");return r.json()}
function db(c,path,method="GET",body){return json(c.url+"/rest/v1/"+path,{method,headers:{apikey:c.service,Authorization:"Bearer "+c.service,"Content-Type":"application/json",Prefer:"return=representation"},...(body?{body:JSON.stringify(body)}:{})})}
function stripe(c,path,params,idem){return json("https://api.stripe.com/v1/"+path,{method:params?"POST":"GET",headers:{Authorization:"Bearer "+c.key,...(params?{"Content-Type":"application/x-www-form-urlencoded"}:{}),...(idem?{"Idempotency-Key":idem}:{})},...(params?{body:new URLSearchParams(params).toString()}:{})})}
export async function verifyWalletSession(c,o){
 const s=await stripe(c,"checkout/sessions/"+encodeURIComponent(o.stripe_session_id));
 if(s.id!==o.stripe_session_id||s.livemode!==false||s.mode!=="payment"||s.currency!=="cny"||s.amount_total!==o.amount_minor||s.client_reference_id!==o.id||s.metadata?.user_id!==o.user_id||s.metadata?.order_id!==o.id||s.metadata?.channel!==o.channel||s.metadata?.purpose!=="vion_wallet_sandbox"||!Array.isArray(s.payment_method_types)||s.payment_method_types.length!==1||s.payment_method_types[0]!==o.channel)throw Error("mismatch");
 if(s.status==="complete"&&s.payment_status==="paid"){return db(c,"rpc/vion_wallet_test_fulfill","POST",{p_id:o.id,p_session:s.id})}
 return {state:s.status==="expired"?"expired":"pending",test_access_until:null};
}
export async function walletWebhook(event){const c=config();if(!c.ready)throw Error("not configured");if(event.livemode!==false)return {ignored:true};if(!["checkout.session.completed","checkout.session.async_payment_succeeded"].includes(event.type))return {ignored:true};const s=event.data?.object;if(s?.metadata?.purpose!=="vion_wallet_sandbox"||!UUID.test(s.metadata.order_id||""))return {ignored:true};const rows=await db(c,"vion_wallet_test_orders?id=eq."+s.metadata.order_id+"&stripe_session_id=eq."+encodeURIComponent(s.id)+"&limit=1");if(!rows.length)throw Error("missing order");return verifyWalletSession(c,rows[0])}
export default async function handler(req,res){
 res.setHeader("Cache-Control","private, no-store");
 if(req.method!=="POST")return res.status(405).json({error:"Method not allowed"});
 const c=config(),token=String(req.headers.authorization||"").match(/^Bearer ([^\s]+)$/i)?.[1];if(!token)return res.status(401).json({error:"Sign in first"});
 if(!c.url||!c.anon)return res.status(503).json({error:"Auth not configured"});
 let u;try{u=await json(c.url+"/auth/v1/user",{headers:{apikey:c.anon,Authorization:"Bearer "+token}})}catch{return res.status(401).json({error:"Invalid session"})}
 if(u.id!==OWNER||u.is_anonymous===true)return res.status(403).json({error:"Owner sandbox only"});
 const b=req.body||{};
 if(b.action==="status")return res.status(200).json({sandbox:true,ready:c.ready,amount_minor:AMOUNT,currency:"cny",live:false});
 if(!c.ready)return res.status(503).json({error:"Sandbox Stripe key not configured"});
 try{
 if(b.action==="create"){
  if(!["wechat_pay","alipay"].includes(b.channel))return res.status(400).json({error:"Invalid channel"});
  // Limit accidental session creation; never accept client price or user ID.
  const recent=await db(c,"vion_wallet_test_orders?user_id=eq."+u.id+"&created_at=gte."+encodeURIComponent(new Date(Date.now()-600000).toISOString())+"&select=id&limit=6");
  if(recent.length>=5)return res.status(429).json({error:"Too many test orders; use existing order"});
  const [o]=await db(c,"vion_wallet_test_orders","POST",{user_id:u.id,channel:b.channel,amount_minor:AMOUNT});
  const p={mode:"payment","payment_method_types[0]":b.channel,"line_items[0][price_data][currency]":"cny","line_items[0][price_data][unit_amount]":String(AMOUNT),"line_items[0][price_data][product]":PRODUCT,"line_items[0][quantity]":"1",client_reference_id:o.id,"metadata[order_id]":o.id,"metadata[user_id]":u.id,"metadata[channel]":b.channel,"metadata[purpose]":"vion_wallet_sandbox",success_url:ORIGIN+"/wallet-test?order="+o.id,cancel_url:ORIGIN+"/wallet-test?order="+o.id};
  if(b.channel==="wechat_pay")p["payment_method_options[wechat_pay][client]"]="web";
  const s=await stripe(c,"checkout/sessions",p,"vion-wallet-test-"+o.id);
  if(s.livemode!==false||typeof s.id!=="string"||!s.id.startsWith("cs_test_")||typeof s.url!=="string"||new URL(s.url).origin!=="https://checkout.stripe.com")throw Error("invalid checkout");
  await db(c,"vion_wallet_test_orders?id=eq."+o.id,"PATCH",{stripe_session_id:s.id});
  return res.status(200).json({order:o.id,url:s.url,sandbox:true});
 }
 if(b.action==="check"&&typeof b.order==="string"&&UUID.test(b.order)){
  const rows=await db(c,"vion_wallet_test_orders?id=eq."+b.order+"&user_id=eq."+u.id+"&limit=1");if(!rows.length)return res.status(404).json({error:"Order not found"});
  const o=rows[0];if(o.state==="paid")return res.status(200).json({state:o.state,test_access_until:o.test_access_until,sandbox:true});if(!o.stripe_session_id)return res.status(200).json({state:"pending",sandbox:true});
  return res.status(200).json({...await verifyWalletSession(c,o),sandbox:true});
 }
 return res.status(400).json({error:"Invalid action"});
 }catch{return res.status(502).json({error:"Test payment unavailable. Check Stripe channel eligibility and server setup."})}
}
