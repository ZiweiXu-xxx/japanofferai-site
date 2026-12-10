import 'react-native-url-polyfill/auto';
import React,{createContext,useContext,useEffect,useState} from 'react';
import {AppState} from 'react-native';
import * as SecureStore from 'expo-secure-store';
import {createClient,processLock} from '@supabase/supabase-js';
import {BASE,SUPABASE_URL,SUPABASE_KEY} from './config';
// Keep tokens in OS-protected storage. Split large JSON sessions into small
// chunks; manifest is switched only once all new chunks have been saved.
const opts={keychainAccessible:SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY};
const manifest=k=>k+'.manifest';
const read=async k=>{const raw=await SecureStore.getItemAsync(manifest(k),opts);if(!raw)return null;const m=JSON.parse(raw);if(!['a','b'].includes(m.slot)||!Number.isInteger(m.n)||m.n<1||m.n>100)throw Error('Invalid secure session');return m};
async function clear(k,m){if(m)for(let i=0;i<m.n;i++)await SecureStore.deleteItemAsync(k+'.'+m.slot+'.'+i,opts)}
const storage={
async getItem(k){const m=await read(k);if(!m)return null;let text='';for(let i=0;i<m.n;i++){const part=await SecureStore.getItemAsync(k+'.'+m.slot+'.'+i,opts);if(part===null)throw Error('Incomplete secure session');text+=part}return text},
async setItem(k,v){const old=await read(k),slot=old?.slot==='a'?'b':'a',encoded=encodeURIComponent(v),parts=encoded.match(/.{1,1200}/g)||[''];if(parts.length>100)throw Error('Session too large');for(let i=0;i<parts.length;i++)await SecureStore.setItemAsync(k+'.'+slot+'.'+i,parts[i],opts);await SecureStore.setItemAsync(manifest(k),JSON.stringify({slot,n:parts.length}),opts);await clear(k,old)},
async removeItem(k){const m=await read(k);await SecureStore.deleteItemAsync(manifest(k),opts);await clear(k,m)}
};
// Decode only after joining all URI-encoded chunks.
const rawGet=storage.getItem;storage.getItem=async k=>{const v=await rawGet(k);return v===null?null:decodeURIComponent(v)};
export const client=createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{storage,autoRefreshToken:true,persistSession:true,detectSessionInUrl:false,lock:processLock}});
const Context=createContext(null);
export function AuthProvider({children}){const [session,setSession]=useState(null),[ready,setReady]=useState(false),[error,setError]=useState('');useEffect(()=>{let live=true;const {data:{subscription}}=client.auth.onAuthStateChange((_event,next)=>{if(live){setSession(next);setReady(true)}});client.auth.getSession().then(({data,error})=>{if(!live)return;if(error)setError('登录状态读取失败，请重新登录。');setSession(data.session||null);setReady(true)}).catch(()=>{if(live){setError('无法读取安全登录状态');setReady(true)}});const state=AppState.addEventListener('change',s=>s==='active'?client.auth.startAutoRefresh():client.auth.stopAutoRefresh());if(AppState.currentState==='active')client.auth.startAutoRefresh();return()=>{live=false;subscription.unsubscribe();state.remove();client.auth.stopAutoRefresh()}},[]);return <Context.Provider value={{session,ready,error}}>{children}</Context.Provider>}
export function useAuth(){return useContext(Context)}
export async function request(path,{auth=false,body,signal}={}){const send=async token=>fetch(BASE+path,{method:body===undefined?'GET':'POST',headers:{Accept:'application/json',...(token?{Authorization:'Bearer '+token}:{}),...(body===undefined?{}:{'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body),signal,cache:'no-store'});let token=(await client.auth.getSession()).data.session?.access_token;if(auth&&!token)throw Object.assign(Error('请先登录 VION'),{status:401});let r=await send(token);if(r.status===401&&token&&!signal?.aborted){const refreshed=await client.auth.refreshSession();if(refreshed.data.session?.access_token)r=await send(refreshed.data.session.access_token)}let d;try{d=await r.json()}catch{throw Object.assign(Error('服务响应异常'),{status:r.status})}if(!r.ok)throw Object.assign(Error(r.status===403?'当前账户尚无该资源的访问权限':r.status===401?'请重新登录':r.status===409?'其他设备已更新，需重新读取':r.status===429?'请求过于频繁，请稍后重试':'服务暂不可用，请稍后重试'),{status:r.status});return d}
