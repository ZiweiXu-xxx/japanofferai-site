// VION public market catalogue: display valid stock quotes only.
const SOURCE="https://finance-board-ziwei-xu-s-projects.vercel.app/api/market";
const EXTRA=[["JPM","摩根大通"],["V","Visa"],["MA","万事达"],["COST","好市多"],["WMT","沃尔玛"],["KO","可口可乐"],["XOM","埃克森美孚"]];
const CORE=["AAPL","MSFT","NVDA","AMZN","GOOGL","META","TSLA","SNDK","MU","AMD","AVGO","PLTR","NFLX","SERV","SYM","RR"];
const num=v=>typeof v==="number"&&Number.isFinite(v)?v:null;
const valid=x=>x&&x.type==="stock"&&num(x.price)>0&&x.ok!==false;
let cache=null,at=0;
async function json(url,timeout=6500,headers={}){
 const ctrl=new AbortController(), timer=setTimeout(()=>ctrl.abort(),timeout);
 try{const r=await fetch(url,{signal:ctrl.signal,headers});if(!r.ok)throw Error("Quote unavailable");return await r.json()}finally{clearTimeout(timer)}
}
function clean(x){return {code:String(x.code),name:String(x.name||x.code),type:"stock",market:String(x.market||x.item?.market||""),price:num(x.price),chg1d:num(x.chg1d),chg7d:num(x.chg7d),chg30d:num(x.chg30d),ema20:num(x.ema20),ema60:num(x.ema60),ema120:num(x.ema120),volumeRatio:num(x.volumeRatio),lastBarDate:x.lastBarDate||null,source:String(x.source||"market data"),series:Array.isArray(x.series)?x.series.slice(-60).filter(p=>num(p.close)>0).map(p=>({date:String(p.date),close:p.close})):[]}}
async function extra([code,name]){
 try{const r=await json("https://api.nasdaq.com/api/quote/"+code+"/info?assetclass=stocks",5000,{"User-Agent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36","Accept":"application/json, text/plain, */*","Referer":"https://www.nasdaq.com/","Origin":"https://www.nasdaq.com"});const q=r?.data?.primaryData;if(!q)return null;
 const parse=v=>{if(typeof v!=="string"||!/^[-+]?\$?[\d,.]+%?$/.test(v.trim()))return null;const n=Number(v.replace(/[$,%]/g,""));return Number.isFinite(n)?n:null};
 const price=parse(q.lastSalePrice);if(!(price>0))return null;
 return {code,name,type:"stock",market:"US",price,chg1d:parse(q.percentageChange),chg7d:null,chg30d:null,ema20:null,ema60:null,ema120:null,volumeRatio:null,lastBarDate:q.lastTradeTimestamp||null,source:"nasdaq",series:[]};
 }catch{return null}
}
export default async function handler(req,res){
 if(req.method!=="GET")return res.status(405).json({error:"Method not allowed"});
 res.setHeader("Cache-Control","s-maxage=60, stale-while-revalidate=120");
 if(cache&&Date.now()-at<120000)return res.status(200).json({...cache,cached:true});
 const [up,extras]=await Promise.all([json(SOURCE).catch(()=>null),Promise.all(EXTRA.map(extra))]);
 const items=(Array.isArray(up?.items)?up.items:[]).filter(valid).map(clean);
 const seen=new Set(items.map(x=>x.code));for(const e of extras){if(e&&!seen.has(e.code)){items.push(e);seen.add(e.code)}}
 const rank=x=>{const i=CORE.indexOf(x.code);return i<0?CORE.length:i};
 items.sort((a,b)=>(b.market==="US")-(a.market==="US")||rank(a)-rank(b));
 const payload={ok:items.length>0,items,failed:[],fetchedAt:up?.fetchedAt||Date.now(),stale:!!up?.stale,financeBoardUrl:"/markets",source:"stock market sources"};
 if(items.length){cache=payload;at=Date.now()}
 return res.status(200).json({...payload,cached:false});
}
