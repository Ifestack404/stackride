import React,{useEffect,useState} from 'react'
import {Button,Badge} from './ui.jsx'
import {Download} from 'lucide-react'
export const load=(k,d)=>{try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch{return d}}
export const save=(k,v)=>localStorage.setItem(k,JSON.stringify(v))
export const Ctx=React.createContext(null)
export const useApp=()=>React.useContext(Ctx)
/* Account role: every account is a Rider or a Driver */
export const ROLES={
  rider:{id:'rider',label:'Rider',icon:'🧑',tagline:'Book rides',desc:'Book rides, track your driver live, pay by Paystack, wallet or cash.',home:'/ride',cta:'Book a ride'},
  driver:{id:'driver',label:'Driver',icon:'🚗',tagline:'Earn driving',desc:'Receive ride requests, complete KYC onboarding, track earnings and payouts.',home:'/driver',cta:'Open driver dashboard'},
}
export const normalizeRole=r=>r==='driver'?'driver':'rider'
export const roleLabel=r=>ROLES[normalizeRole(r)].label
export const savedRole=()=>normalizeRole(load('sr-role','rider'))
export function persistRole(role){const r=normalizeRole(role);save('sr-role',r);return r}
/* buyer-impress helpers */
export const carbonSaved=(km,clsId)=>clsId==='bike'?+(km*0.21).toFixed(1):+(km*0.06).toFixed(1) // kg CO2 vs solo petrol car (demo estimate)
export const pointsFor=fare=>Math.max(5,Math.round(fare/100))
export function surgeInfo(city){const h=new Date().getHours();const peak=(h>=7&&h<=9)||(h>=16&&h<=20)
  if(city!=='lagos')return{mult:1,why:'Normal demand in Houston right now — no surge.'}
  return peak?{mult:1.3,why:'Peak hour in Lagos — more riders than drivers nearby, so fares rise to bring more drivers online.'}
    :{mult:1.15,why:'High demand in Lagos right now — surge brings more drivers to your area and is always shown before you confirm.'}}
export async function osrmRoute(points){ // real road routing via OSRM, straight-line fallback
  const coords=points.map(x=>x.lng+','+x.lat).join(';')
  const r=await fetch(`https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson`)
  const j=await r.json();const route=j.routes?.[0];if(!route)throw new Error('no route')
  return{km:+(route.distance/1000).toFixed(1),mins:Math.max(3,Math.round(route.duration/60)),
    coords:route.geometry.coordinates.map(c=>[c[1],c[0]]),source:'OSRM live routing'}}
export function notify(title,body){try{if('Notification' in window&&Notification.permission==='granted')new Notification(title,{body,icon:'/icon-192.png'})}catch{}}
export async function enableNotifications(toast){if(!('Notification' in window))return toast('Notifications not supported in this browser')
  const perm=await Notification.requestPermission()
  if(perm==='granted'){notify('StackRide notifications on 🔔','Driver arrival, scheduled reminders and receipts will appear here.');toast('Notifications enabled ✓')}
  else toast('Notification permission not granted — enable it in browser settings')}
const isStandalone=()=>window.matchMedia?.('(display-mode: standalone)').matches||window.navigator.standalone===true
const isIOS=()=>/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
export function InstallButton({className=''}){
  const{toast}=useApp();const[ready,setReady]=useState(!!window.__srInstall);const[done,setDone]=useState(isStandalone())
  useEffect(()=>{const on=()=>setReady(true);const off=()=>{setDone(true);toast('StackRide installed ✓')}
    window.addEventListener('sr-install-ready',on);window.addEventListener('appinstalled',off)
    return ()=>{window.removeEventListener('sr-install-ready',on);window.removeEventListener('appinstalled',off)}},[])
  if(done)return <Badge tone="ok">✓ App installed</Badge>
  const install=async()=>{const p=window.__srInstall
    if(p){p.prompt();const r=await p.userChoice;if(r.outcome==='accepted'){window.__srInstall=null;setDone(true)}}
    else if(isIOS())toast('iPhone: tap Share ⎙ then “Add to Home Screen”')
    else toast('Browser menu → Install app / Add to Home Screen')}
  return <Button variant="ghost" className={className} onClick={install}><Download size={16}/> {ready?'Install StackRide app':'Install app'}</Button>
}
