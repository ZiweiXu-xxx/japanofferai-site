// Server-only course rights. All caller identities must be verified via Auth.
export const OWNER="c675c693-8615-4875-887b-b410631cf7ec";
export async function hasCodeAccess(rest,h,userId){
 const q=new URLSearchParams({select:"id",redeemed_by:"eq."+userId,revoked_at:"is.null",redeemed_at:"not.is.null",or:"(access_expires_at.is.null,access_expires_at.gt."+new Date().toISOString()+")",limit:"1"});
 const r=await fetch(rest+"vion_course_codes?"+q,{headers:h});
 if(!r.ok)throw Error("Course code access unavailable");
 const rows=await r.json();if(!Array.isArray(rows))throw Error("Course code access unavailable");return rows.length>0;
}
export async function hasOrderAccess(rest,h,userId,preview=false){
 const q=new URLSearchParams({select:"id",user_id:"eq."+userId,limit:"1"});
 if(preview)q.set("status","eq.pending");else q.set("or","(status.eq.approved,and(status.eq.pending,trial_until.gt."+new Date().toISOString()+"))");
 if(preview)q.set("preview_until","gt."+new Date().toISOString());
 const r=await fetch(rest+"vion_order_claims?"+q,{headers:h});
 if(!r.ok)throw Error("Order access unavailable");
 const rows=await r.json();if(!Array.isArray(rows))throw Error("Order access unavailable");return rows.length>0;
}
export async function hasCourseAccess(rest,h,userId){
 if(userId===OWNER)return true;
 if(await hasCodeAccess(rest,h,userId))return true;
 if(await hasOrderAccess(rest,h,userId))return true;
 const q=new URLSearchParams({select:"id",user_id:"eq."+userId,or:"(status.eq.approved,and(status.eq.pending,trial_until.gt."+new Date().toISOString()+"))",limit:"1"});
 const uid=await fetch(rest+"vion_uid_claims?"+q,{headers:h});
 if(!uid.ok)throw Error("UID course access unavailable");
 const uidRows=await uid.json();if(!Array.isArray(uidRows))throw Error("UID course access unavailable");if(uidRows.length)return true;
 const own="user_id=eq."+encodeURIComponent(userId),now=Date.now();
 const [e,m]=await Promise.all([fetch(rest+"vion_academy_entitlements?"+own+"&course_id=eq.english-3000-v1&select=expires_at,revoked_at",{headers:h}),fetch(rest+"vion_memberships?"+own+"&plan=eq.pro&select=plan,starts_at,expires_at,revoked_at",{headers:h})]);
 if(!e.ok||!m.ok)throw Error("Course rights unavailable");
 const [rights,members]=await Promise.all([e.json(),m.json()]);
 if(!Array.isArray(rights)||!Array.isArray(members))throw Error("Course rights unavailable");
 return rights.some(x=>!x.revoked_at&&(!x.expires_at||Date.parse(x.expires_at)>now))||members.some(x=>x.plan==="pro"&&!x.revoked_at&&Date.parse(x.starts_at)<=now&&(!x.expires_at||Date.parse(x.expires_at)>now));
}
