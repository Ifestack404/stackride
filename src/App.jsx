import React,{useEffect,useMemo,useRef,useState} from 'react'
import {BrowserRouter,Routes,Route,Link,NavLink,useNavigate,useLocation} from 'react-router-dom'
import {Car,MapPin,Navigation,Clock,Wallet as WalletIcon,History as HistoryIcon,Shield,Star,Phone,MessageCircle,Share2,X,Menu,Sun,Moon,Home as HomeIcon,User,LayoutDashboard,BarChart3,Tag,Heart,Calendar,Search,ChevronRight,Check,Bell,LogOut,Download,CircleDollarSign,Route as RouteIcon,Headset,Siren} from 'lucide-react'
import {CITIES,PLACES,CLASSES,DRIVERS,PROMOS,SEED_TRIPS,FAQS,routeStats,fareFor,money} from './data.js'
import {Button,Badge,Card,Input,Label,Switch,Tabs,Progress,Avatar,Accordion,Dialog,Toasts,Stars} from './ui.jsx'
import {supabase,supabaseReady} from './supabase.js'
import {payWithPaystack,paystackConfigured,paystackTestMode} from './payments.js'
import {clientConfig,mapsConfigured,mapsPlaces,mapsDirections,smsSend,smsVerify,emailReceipt,kycVerify,paystackSplit,registerPush,broadcastDriverLocation,subscribeDriverLocation,watchGeolocation,fetchIntegrationStatus} from './integrations.js'

const load=(k,d)=>{try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch{return d}}
const save=(k,v)=>localStorage.setItem(k,JSON.stringify(v))
const Ctx=React.createContext(null)
const useApp=()=>React.useContext(Ctx)
/* buyer-impress helpers */
const carbonSaved=(km,clsId)=>clsId==='bike'?+(km*0.21).toFixed(1):+(km*0.06).toFixed(1) // kg CO2 vs solo petrol car (demo estimate)
const pointsFor=fare=>Math.max(5,Math.round(fare/100))
function surgeInfo(city){const h=new Date().getHours();const peak=(h>=7&&h<=9)||(h>=16&&h<=20)
  if(city!=='lagos')return{mult:1,why:'Normal demand in Houston right now — no surge.'}
  return peak?{mult:1.3,why:'Peak hour in Lagos — more riders than drivers nearby, so fares rise to bring more drivers online.'}
    :{mult:1.15,why:'High demand in Lagos right now — surge brings more drivers to your area and is always shown before you confirm.'}}
async function osrmRoute(points){ // real road routing via OSRM, straight-line fallback
  const coords=points.map(x=>x.lng+','+x.lat).join(';')
  const r=await fetch(`https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson`)
  const j=await r.json();const route=j.routes?.[0];if(!route)throw new Error('no route')
  return{km:+(route.distance/1000).toFixed(1),mins:Math.max(3,Math.round(route.duration/60)),
    coords:route.geometry.coordinates.map(c=>[c[1],c[0]]),source:'OSRM live routing'}}
function notify(title,body){try{if('Notification' in window&&Notification.permission==='granted')new Notification(title,{body,icon:'/icon-192.png'})}catch{}}
async function enableNotifications(toast){if(!('Notification' in window))return toast('Notifications not supported in this browser')
  const perm=await Notification.requestPermission()
  if(perm==='granted'){notify('StackRide notifications on 🔔','Driver arrival, scheduled reminders and receipts will appear here.');toast('Notifications enabled ✓')}
  else toast('Notification permission not granted — enable it in browser settings')}

function Provider({children}){
  const [theme,setTheme]=useState(()=>localStorage.getItem('sr-theme')||'dark')
  const [city,setCity]=useState(()=>load('sr-city','lagos'))
  const [user,setUser]=useState(()=>load('sr-user',null))
  const [trips,setTrips]=useState(()=>load('sr-trips',SEED_TRIPS))
  const [wallet,setWallet]=useState(()=>load('sr-wallet',12500))
  const [saved,setSaved]=useState(()=>load('sr-saved',[{label:'Home',placeId:'lekki'},{label:'Work',placeId:'vi'}]))
  const [scheduled,setScheduled]=useState(()=>load('sr-scheduled',[]))
  const [promo,setPromo]=useState(()=>load('sr-promo',null))
  const [points,setPoints]=useState(()=>load('sr-points',340))
  const [favRoutes,setFavRoutes]=useState(()=>load('sr-fav-routes',[]))
  const [payments,setPayments]=useState(()=>load('sr-payments',[]))
  const [toasts,setToasts]=useState([])
  const toast=msg=>{const id=Date.now()+Math.random();setToasts(t=>[...t,{id,msg}]);setTimeout(()=>setToasts(t=>t.filter(x=>x.id!==id)),3400)}
  useEffect(()=>{document.documentElement.dataset.theme=theme;localStorage.setItem('sr-theme',theme)},[theme])
  useEffect(()=>save('sr-city',city),[city]);useEffect(()=>save('sr-user',user),[user])
  useEffect(()=>save('sr-trips',trips),[trips]);useEffect(()=>save('sr-wallet',wallet),[wallet])
  useEffect(()=>save('sr-saved',saved),[saved]);useEffect(()=>save('sr-scheduled',scheduled),[scheduled]);useEffect(()=>save('sr-promo',promo),[promo])
  useEffect(()=>save('sr-points',points),[points]);useEffect(()=>save('sr-fav-routes',favRoutes),[favRoutes]);useEffect(()=>save('sr-payments',payments),[payments])
  useEffect(()=>{const iv=setInterval(()=>{const now=Date.now();scheduled.forEach(r=>{const at=new Date(r.at).getTime()
    if(r.remind!==false&&at>now&&at-now<30*60000&&!r.reminded){notify('StackRide scheduled ride soon 🚗',r.from+' → '+r.to+' at '+new Date(r.at).toLocaleTimeString())
    setScheduled(x=>x.map(y=>y.id===r.id?{...y,reminded:true}:y))}})},60000);return ()=>clearInterval(iv)},[scheduled])
  useEffect(()=>{if(!supabase)return;supabase.auth.getSession().then(({data})=>{if(data.session?.user){const u=data.session.user;setUser({name:u.user_metadata?.full_name||u.email,email:u.email,avatar:u.user_metadata?.avatar_url||'',provider:'supabase'})}})
    const {data:lis}=supabase.auth.onAuthStateChange((_e,s)=>{if(s?.user){const u=s.user;setUser({name:u.user_metadata?.full_name||u.email,email:u.email,avatar:u.user_metadata?.avatar_url||'',provider:'supabase'})}})
    return ()=>lis.subscription.unsubscribe()},[])
  return <Ctx.Provider value={{theme,setTheme,city,setCity,user,setUser,trips,setTrips,wallet,setWallet,saved,setSaved,scheduled,setScheduled,promo,setPromo,points,setPoints,favRoutes,setFavRoutes,payments,setPayments,toast}}>{children}<Toasts items={toasts}/></Ctx.Provider>
}

function ScrollTop(){const{pathname}=useLocation();useEffect(()=>window.scrollTo(0,0),[pathname]);return null}

const isStandalone=()=>window.matchMedia?.('(display-mode: standalone)').matches||window.navigator.standalone===true
const isIOS=()=>/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
function InstallButton({className=''}){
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
function Header(){
  const{theme,setTheme,city,setCity,user}=useApp();const[open,setOpen]=useState(false)
  const links=[['/','Home'],['/ride','Book a ride'],['/history','Trips'],['/wallet','Wallet'],['/pricing','Pricing'],['/driver','Drive'],['/admin','Admin'],['/integrations','Integrations']]
  return <header className="header"><div className="wrap header-in">
    <Link to="/" className="logo"><span className="logo-mark">S</span>Stack<b>Ride</b></Link>
    <nav className="nav">{links.map(([to,l])=><NavLink key={to} to={to} className={({isActive})=>isActive?'active':''}>{l}</NavLink>)}</nav>
    <div className="header-actions">
      <div className="city-toggle" role="group" aria-label="City">{Object.values(CITIES).map(c=><button key={c.id} className={city===c.id?'on':''} onClick={()=>setCity(c.id)}>{c.name}</button>)}</div>
      <button className="icon-btn" aria-label="Toggle theme" onClick={()=>setTheme(theme==='dark'?'light':'dark')}>{theme==='dark'?<Sun size={18}/>:<Moon size={18}/>}</button>
      {user?<Link to="/account" className="user-chip"><Avatar src={user.avatar} name={user.name} size={30}/><span>{String(user.name).split(' ')[0]}</span></Link>
      :<Link to="/account"><Button>Sign in</Button></Link>}
      <button className="icon-btn burger" aria-label="Menu" onClick={()=>setOpen(!open)}>{open?<X size={20}/>:<Menu size={20}/>}</button>
    </div>
  </div>
  {open&&<nav className="mobile-nav">{links.map(([to,l])=><NavLink key={to} to={to} onClick={()=>setOpen(false)}>{l}</NavLink>)}<NavLink to="/saved" onClick={()=>setOpen(false)}>Saved places</NavLink><NavLink to="/safety" onClick={()=>setOpen(false)}>Safety</NavLink><NavLink to="/support" onClick={()=>setOpen(false)}>Support</NavLink><NavLink to="/integrations" onClick={()=>setOpen(false)}>Integrations</NavLink><NavLink to="/account" onClick={()=>setOpen(false)}>Account</NavLink></nav>}
  </header>
}
function Footer(){
  return <footer className="footer"><div className="wrap">
    <div className="footer-grid">
      <div><Link to="/" className="logo"><span className="logo-mark">S</span>Stack<b>Ride</b></Link>
      <p>Ride-hailing for Lagos ↔ Houston. Concept demo — drivers, trips and prices are sample data, no real rides are dispatched.</p>
      <Badge tone="accent">Concept demo by IFE STACK</Badge></div>
      <div><h4>Ride</h4><Link to="/ride">Book a ride</Link><Link to="/pricing">Pricing</Link><Link to="/saved">Saved places</Link><Link to="/history">Trip history</Link></div>
      <div><h4>Drive</h4><Link to="/driver">Driver dashboard</Link><Link to="/admin">Admin overview</Link><Link to="/wallet">Wallet</Link></div>
      <div><h4>Trust</h4><Link to="/safety">Safety</Link><Link to="/support">Support & FAQ</Link><Link to="/account">Account</Link><Link to="/integrations">Integrations status</Link></div>
      <div><h4>Want an app like this?</h4><p>IFE STACK builds MVPs, web apps and automations.</p><a className="btn btn-primary" href="https://ifeoluwaportfolio-ten.vercel.app/contact" target="_blank" rel="noreferrer">Hire IFE STACK</a>
      <a className="btn btn-ghost" href="https://wa.me/2348055246808" target="_blank" rel="noreferrer">WhatsApp</a><InstallButton/></div>
    </div>
    <div className="footer-base">© 2026 StackRide · Concept demo · Map © OpenStreetMap contributors</div>
  </div></footer>
}
function Layout({children}){return <><Header/><main>{children}</main><Footer/><MobileTabs/></>}
function MobileTabs(){
  const tabs=[[ '/',HomeIcon,'Home'],['/ride',Car,'Ride'],['/history',HistoryIcon,'Trips'],['/wallet',WalletIcon,'Wallet'],['/account',User,'Account']]
  return <nav className="mobile-tabs">{tabs.map(([to,Icon,l])=><NavLink key={to} to={to} className={({isActive})=>isActive?'active':''}><Icon size={20}/><span>{l}</span></NavLink>)}</nav>
}

/* ---------- Map ---------- */
function RideMap({city,from,to,stops=[],coords=null,carPos,height=420}){
  const ref=useRef(null);const mapRef=useRef(null);const layerRef=useRef(null)
  useEffect(()=>{
    if(!window.L||!ref.current)return
    if(!mapRef.current){
      mapRef.current=window.L.map(ref.current,{scrollWheelZoom:true}).setView(CITIES[city].center,12)
      window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap contributors',maxZoom:19}).addTo(mapRef.current)
      layerRef.current=window.L.layerGroup().addTo(mapRef.current)
    }
    const map=mapRef.current,layer=layerRef.current;layer.clearLayers()
    const icon=(html,cls)=>window.L.divIcon({className:'pin '+cls,html,iconSize:[34,34],iconAnchor:[17,17]})
    if(from)window.L.marker([from.lat,from.lng],{icon:icon('●','pin-from')}).addTo(layer).bindTooltip('Pickup: '+from.name)
    stops.forEach((st,i)=>window.L.marker([st.lat,st.lng],{icon:icon(String(i+1),'pin-stop')}).addTo(layer).bindTooltip('Stop '+(i+1)+': '+st.name))
    if(to)window.L.marker([to.lat,to.lng],{icon:icon('⚑','pin-to')}).addTo(layer).bindTooltip('Drop-off: '+to.name)
    if(from&&to){
      const mid={lat:(from.lat+to.lat)/2+0.012,lng:(from.lng+to.lng)/2}
      const pts=coords&&coords.length>1?coords:[[from.lat,from.lng],...stops.map(st=>[st.lat,st.lng]),[mid.lat,mid.lng],[to.lat,to.lng]]
      window.L.polyline(pts,{color:'#ffd60a',weight:5,opacity:.95}).addTo(layer)
      window.L.polyline(pts,{color:'#0b0e13',weight:9,opacity:.25}).addTo(layer)
      if(carPos)window.L.marker(carPos,{icon:icon('🚗','pin-car'),zIndexOffset:1000}).addTo(layer)
      map.fitBounds(window.L.latLngBounds(pts).pad(0.25))
    }else{
      map.setView(CITIES[city].center,12)
      PLACES.filter(p=>p.city===city).slice(0,6).forEach(p=>window.L.circleMarker([p.lat,p.lng],{radius:5,color:'#2dd4bf',fillOpacity:.8}).addTo(layer).bindTooltip(p.name))
    }
  },[city,from,to,JSON.stringify(stops.map(x=>x.id)),coords&&coords.length,carPos&&carPos.join(',')])
  return <div className="map-box" style={{height}}><div ref={ref} className="map" role="img" aria-label="Ride map"/></div>
}
function PlaceSearch({label,value,onChange,city,placeholder}){
  const[q,setQ]=useState('');const[open,setOpen]=useState(false);const[geo,setGeo]=useState([]);const{toast}=useApp()
  const local=PLACES.filter(p=>p.city===city&&((p.name+' '+p.area).toLowerCase().includes(q.toLowerCase())))
  useEffect(()=>{if(q.length<4){setGeo([]);return}const t=setTimeout(async()=>{
    const viaMaps=await mapsPlaces(q,CITIES[city].name) // Google Places/Mapbox when keys set
    if(viaMaps){setGeo(viaMaps.map(x=>({...x,city})));return}
    try{const r=await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=4&q=${encodeURIComponent(q+', '+CITIES[city].name)}`);const j=await r.json()
    setGeo(j.map((x,i)=>({id:'geo-'+i,city,name:x.display_name.split(',').slice(0,2).join(','),area:x.display_name.split(',').slice(2,4).join(','),lat:+x.lat,lng:+x.lon,icon:'🔎'})))}catch{setGeo([])}
  },600);return ()=>clearTimeout(t)},[q,city])
  return <div className="place-search"><Label>{label}</Label>
    <div className="search-row"><MapPin size={18}/><input className="input bare" placeholder={placeholder} value={open?q:(value?value.name:'')}
      onFocus={()=>{setOpen(true);setQ('')}} onChange={e=>setQ(e.target.value)} aria-label={label}/></div>
    {open&&<div className="suggestions">
      {[...local,...geo].slice(0,8).map(p=><button key={p.id} onClick={()=>{onChange(p);setOpen(false)}}><span>{p.icon}</span><span><b>{p.name}</b><small>{p.area}</small></span></button>)}
      {!local.length&&!geo.length&&<p className="muted pad">No places found — try Lekki, Ikeja, Galleria…</p>}
      <button className="suggest-close" onClick={()=>setOpen(false)}>Close</button>
    </div>}
  </div>
}

/* ---------- Booking flow ---------- */
function BookingPanel({compact=false,onRoute}){
  const{city,promo,setPromo,scheduled,setScheduled,toast,wallet,setWallet,user,favRoutes,setFavRoutes,setPayments}=useApp();const nav=useNavigate()
  const places=PLACES.filter(p=>p.city===city)
  const[from,setFrom]=useState(places[0]);const[to,setTo]=useState(places[1]);const[clsId,setClsId]=useState('economy')
  const[when,setWhen]=useState('now');const[dateTime,setDateTime]=useState('');const[pay,setPay]=useState('wallet');const[code,setCode]=useState('')
  const[stops,setStops]=useState([]);const[riders,setRiders]=useState(1);const[flight,setFlight]=useState('')
  const[route,setRoute]=useState(null);const[routing,setRouting]=useState(false);const[paying,setPaying]=useState(false)
  const[showSurge,setShowSurge]=useState(false)
  useEffect(()=>{const p=PLACES.filter(x=>x.city===city);setFrom(p[0]);setTo(p[1]);setStops([])},[city])
  const points=[from,...stops,to].filter(Boolean)
  const fallback=from&&to?points.slice(1).reduce((a,p,i)=>{const st=routeStats(points[i],p);return{km:+(a.km+st.km).toFixed(1),mins:a.mins+st.mins}},{km:0,mins:0}):null
  useEffect(()=>{if(!from||!to)return;let live=true;setRouting(true)
    const t=setTimeout(()=>{(async()=>{const viaMaps=await mapsDirections(points);if(viaMaps)return viaMaps;return osrmRoute(points)})().then(r=>{if(live){setRoute(r);setRouting(false)}})
      .catch(()=>{if(live){setRoute(null);setRouting(false)}})},350)
    return ()=>{live=false;clearTimeout(t)}},[from,to,JSON.stringify(stops.map(x=>x.id))])
  const stats=route||fallback
  useEffect(()=>{if(onRoute&&from&&to)onRoute({from,to,stops,coords:route?.coords||null})},[from,to,stops,route])
  const surge=surgeInfo(city);const cls=CLASSES.find(c=>c.id===clsId)
  const rawFare=stats?fareFor(cls,stats,surge.mult):0
  const fare=promo?Math.round(rawFare*(1-promo.pct/100)):rawFare
  const airport=places.find(p=>/airport/i.test(p.name))
  const isFav=from&&to&&favRoutes.some(f=>f.fromId===from.id&&f.toId===to.id&&f.city===city)
  const toggleFav=()=>{if(isFav){setFavRoutes(f=>f.filter(x=>!(x.fromId===from.id&&x.toId===to.id)));toast('Removed from favourite routes')}
    else{setFavRoutes(f=>[{fromId:from.id,toId:to.id,fromName:from.name,toName:to.name,city},...f].slice(0,6));toast('Route saved to favourites ⭐ Rebook in one tap')}}
  const book=async()=>{
    if(!from||!to||from.id===to.id)return toast('Pick different pickup and drop-off places')
    if(when==='later'){
      if(!dateTime)return toast('Choose a date and time to schedule')
      setScheduled(s=>[{id:'SCH-'+Date.now().toString().slice(-5),from:from.name,to:to.name,cls:cls.name,fare,city,at:dateTime,flight,remind:true},...s])
      toast('Ride scheduled ✓ Reminder 30 min before pickup');notify('StackRide ride scheduled 🚗',from.name+' → '+to.name+' · '+new Date(dateTime).toLocaleString());return
    }
    let payment=null
    if(pay==='paystack'){
      setPaying(true)
      try{payment=await payWithPaystack({email:user?.email,amountNgn:fare,purpose:'ride',
        metadata:{route:from.name+' to '+to.name,class:cls.name,city}})
        setPayments(p=>[payment,...p]);toast('Paystack payment verified ✓ '+payment.reference)}
      catch(e){setPaying(false);return toast(e.message)}
      setPaying(false)
    }
    if(pay==='wallet'&&wallet<fare)return toast('Wallet balance too low — top up in Wallet or pay with Paystack/cash')
    sessionStorage.setItem('sr-active-trip',JSON.stringify({from,to,stops,clsId,fare,rawFare,pay,city,stats,coords:route?.coords||null,riders,flight,paymentRef:payment?.reference||null,paymentChannel:payment?.channel||null}))
    nav('/trip')
  }
  return <Card className="booking">
    <div className="booking-head"><h3>Where to?</h3><Badge>{CITIES[city].name} · {CITIES[city].country}</Badge></div>
    {favRoutes.filter(f=>f.city===city).length>0&&<div className="fav-row"><span className="muted small">⭐ Favourites:</span>
      {favRoutes.filter(f=>f.city===city).map((f,i)=><button key={i} className="chip" onClick={()=>{const a=PLACES.find(p=>p.id===f.fromId),b=PLACES.find(p=>p.id===f.toId);if(a&&b){setFrom(a);setTo(b);toast('Favourite route loaded — one tap to rebook')}}}>{f.fromName.split('—')[0]} → {f.toName.split('—')[0]}</button>)}</div>}
    <PlaceSearch label="Pickup" value={from} onChange={setFrom} city={city} placeholder="Pickup location"/>
    {stops.map((st,i)=><div key={i} className="stop-row"><PlaceSearch label={'Stop '+(i+1)} value={st} city={city} placeholder="Add a stop"
      onChange={p=>setStops(x=>x.map((y,j)=>j===i?p:y))}/>
      <button className="icon-btn" aria-label="Remove stop" onClick={()=>setStops(x=>x.filter((_,j)=>j!==i))}><X size={16}/></button></div>)}
    <div className="row-gap slim-row">
      <button className="swap" aria-label="Swap places" onClick={()=>{setFrom(to);setTo(from)}}>⇅ Swap</button>
      {stops.length<2&&<button className="swap" onClick={()=>setStops(x=>[...x,places.find(p=>p.id!==from?.id&&p.id!==to?.id)||places[2]])}>＋ Add stop</button>}
      <button className="swap" onClick={toggleFav}>{isFav?'⭐ Saved route':'☆ Save route'}</button>
    </div>
    <PlaceSearch label="Drop-off" value={to} onChange={setTo} city={city} placeholder="Where are you going?"/>
    {airport&&<div className="airport-row"><span>✈️ Airport ride:</span>
      <button className="chip" onClick={()=>{setTo(airport);setWhen('later');toast('Airport drop-off set — pick your flight time')}}>To {airport.name.split('—')[0]}</button>
      <button className="chip" onClick={()=>{setFrom(airport);toast('Airport pickup set — driver meets you at arrivals')}}>From airport</button>
      <Input placeholder="Flight no. (optional)" value={flight} onChange={e=>setFlight(e.target.value.toUpperCase())} aria-label="Flight number"/></div>}
    {stats&&<div className="route-meta"><span><RouteIcon size={15}/> {stats.km} km</span><span><Clock size={15}/> ~{stats.mins} min</span>
      <Badge tone={route?'ok':''}>{routing?'Routing…':route?'Real road route · '+(route.source||'OSRM'):'Estimated route'}</Badge>
      {surge.mult>1&&<button className="surge-btn" onClick={()=>setShowSurge(!showSurge)}><Badge tone="warn">Surge ×{surge.mult} — why?</Badge></button>}</div>}
    {showSurge&&<p className="surge-why">⚡ {surge.why} Wait ~20 min and surge usually drops — or book StackBike to beat traffic.</p>}
    <div className="class-list" role="radiogroup" aria-label="Car class">
      {CLASSES.map(c=>{const f=stats?fareFor(c,stats,surge.mult):0;const d=promo?Math.round(f*(1-promo.pct/100)):f
        return <button key={c.id} role="radio" aria-checked={clsId===c.id} className={'class-row '+(clsId===c.id?'on':'')} onClick={()=>setClsId(c.id)}>
        <span className="class-icon">{c.icon}</span><span className="class-info"><b>{c.name}</b><small>{c.desc} · {c.seats} seat{c.seats>1?'s':''} · {c.eta} min away</small></span>
        <span className="class-fare"><b>{money(d,city)}</b>{promo&&<small className="strike">{money(f,city)}</small>}</span></button>})}
    </div>
    <div className="split-row"><span>👥 Fare split</span>
      <span className="row-gap slim-row">{[1,2,3,4].map(n=><button key={n} className={'chip '+(riders===n?'on':'')} onClick={()=>setRiders(n)}>{n} rider{n>1?'s':''}</button>)}</span>
      {riders>1&&<span><b>{money(Math.ceil(fare/riders),city)}</b> each
        <button className="swap" onClick={()=>{navigator.clipboard?.writeText('Split my StackRide: '+money(Math.ceil(fare/riders),city)+' each for '+from.name+' → '+to.name+' · '+location.origin+'/ride');toast('Split request copied — send to your riders')}}> Share split</button></span>}</div>
    <Tabs tabs={[{id:'now',label:'Ride now'},{id:'later',label:'Schedule'}]} value={when} onChange={setWhen}/>
    {when==='later'&&<><Input type="datetime-local" value={dateTime} onChange={e=>setDateTime(e.target.value)} aria-label="Schedule date and time"/>
      <p className="muted small">🔔 Reminder 30 min before pickup. <button className="swap" onClick={()=>enableNotifications(toast)}>Enable notifications</button></p></>}
    <div className="pay-row">
      <select className="input" value={pay} onChange={e=>setPay(e.target.value)} aria-label="Payment method">
        <option value="wallet">Wallet · {money(wallet,city)}</option>
        <option value="paystack">Paystack · card / transfer / USSD{paystackTestMode?' (test mode)':''}</option>
        <option value="cash">Cash</option>
      </select>
      <div className="promo-row"><Input placeholder="Promo code" value={code} onChange={e=>setCode(e.target.value.toUpperCase())} aria-label="Promo code"/>
      <Button variant="ghost" onClick={()=>{const p=PROMOS.find(x=>x.code===code.trim());if(p){setPromo(p);toast(p.code+' applied — '+p.desc)}else toast('Promo not found. Try STACK20')}}>Apply</Button></div>
    </div>
    {pay==='paystack'&&<p className="muted small">{paystackConfigured
      ?'💳 Paystack '+(paystackTestMode?'test mode — no real money. ':'')+'Card, bank transfer, USSD, QR & more. Verified server-side before your ride starts.'
      :'⚠️ Paystack not configured yet — add VITE_PAYSTACK_PUBLIC_KEY in Vercel. Wallet/cash work now.'}</p>}
    {promo&&<p className="promo-on"><Tag size={14}/> {promo.code} · {promo.desc} <button onClick={()=>setPromo(null)}>Remove</button></p>}
    <Button className="big" onClick={book} disabled={paying}>{paying?'Opening Paystack…':when==='later'?'Schedule ride':'Confirm '+cls.name} · {money(fare,city)}</Button>
    <p className="muted small">Upfront fare, no surprises. 🌱 Saves ~{stats?carbonSaved(stats.km,clsId):0} kg CO₂ vs solo car · Earn {pointsFor(fare)} loyalty points. Demo booking — no real driver is dispatched.</p>
    {!compact&&scheduled.length>0&&<div className="scheduled"><h4>Scheduled rides</h4>{scheduled.map(s=><div key={s.id} className="mini-row"><span><b>{s.from} → {s.to}</b><small>{new Date(s.at).toLocaleString()} · {s.cls}{s.flight?' · ✈️ '+s.flight:''} · 🔔 reminder on</small></span><b>{money(s.fare,s.city)}</b>
      <button aria-label="Cancel scheduled ride" onClick={()=>setScheduled(x=>x.filter(y=>y.id!==s.id))}><X size={16}/></button></div>)}</div>}
  </Card>
}

function Home(){
  const{city}=useApp();const places=PLACES.filter(p=>p.city===city);const[routeView,setRouteView]=useState(null)
  return <>
  <section className="hero"><div className="wrap hero-grid">
    <div>
      <Badge tone="accent">Concept demo · Lagos ↔ Houston</Badge>
      <h1>Your ride,<br/><span>stacked & ready.</span></h1>
      <p>Book in seconds, watch your driver arrive on a live map, pay by Paystack, wallet or cash. StackRide shows a complete ride-hailing product — rider app, driver dashboard and admin.</p>
      <div className="hero-cta"><Link to="/ride"><Button className="big">Book a ride</Button></Link><Link to="/driver"><Button variant="ghost" className="big">Drive with StackRide</Button></Link></div>
      <div className="hero-stats"><div><b>4</b><span>car classes</span></div><div><b>2</b><span>cities</span></div><div><b>~4 min</b><span>avg pickup*</span></div><div><b>24/7</b><span>support</span></div></div>
      <p className="muted small">*Demo figures for illustration.</p>
    </div>
    <BookingPanel compact onRoute={setRouteView}/>
  </div></section>
  <section className="wrap section"><h2>Live map, real streets</h2><p className="muted">OpenStreetMap tiles with pickup, drop-off and route — switch city in the header to jump Lagos ↔ Houston.</p>
    <RideMap city={city} from={routeView?.from||places[0]} to={routeView?.to||places[1]} stops={routeView?.stops||[]} coords={routeView?.coords} height={380}/></section>
  <section className="wrap section"><div className="section-head"><h2>Choose your ride</h2><Link to="/pricing">See pricing <ChevronRight size={16}/></Link></div>
    <div className="grid4">{CLASSES.map(c=><Card key={c.id} className="class-card"><img src={c.img} alt={c.name}/><div className="pad"><span className="class-icon">{c.icon}</span><h3>{c.name}</h3><p className="muted">{c.desc}</p>
    <p><b>{money(c.base,city)}</b> base · {c.seats} seats · {c.eta} min away</p><Link to="/ride"><Button variant="ghost">Book {c.name}</Button></Link></div></Card>)}</div></section>
  <section className="wrap section"><h2>Why riders pick StackRide</h2><div className="grid3">
    {[[Shield,'Safety first','Share your live trip, verified drivers, in-app SOS and trip PIN.'],[CircleDollarSign,'Paystack payments','Card, bank transfer, USSD, QR — verified server-side. Test mode, no real money.'],[Navigation,'Real road routing','Live OSRM routes, multi-stop trips, airport presets and fare split with friends.'],[Calendar,'Schedule ahead','Airport runs and early meetings, matched before pickup.'],[Tag,'Loyalty + promos','Earn points every ride, redeem for wallet credit. STACK20 takes 20% off.'],[Headset,'24/7 support','Real help in the app, plus a full FAQ and safety centre.']].map(([Icon,t,d])=>
    <Card key={t} className="feature"><Icon size={26}/><h3>{t}</h3><p className="muted">{d}</p></Card>)}
  </div></section>
  <section className="wrap section"><div className="section-head"><h2>Meet some drivers</h2><Badge>Demo profiles</Badge></div>
    <div className="grid4">{DRIVERS.filter(d=>d.city===city).slice(0,4).map(d=><Card key={d.id} className="driver-card"><Avatar src={d.photo} name={d.name} size={64}/>
    <h3>{d.name}</h3><p className="muted">{d.car} · {d.color}</p><p><Star size={15} className="star"/> {d.rating} · {d.trips.toLocaleString()} trips</p>
    <Badge tone={d.online?'ok':''}>{d.online?'Online now':'Offline'}</Badge></Card>)}</div></section>
  <section className="wrap section cta-band"><div><h2>Want a ride app for your city or fleet?</h2><p>IFE STACK can build this for real — rider app, driver app, dispatch and payments.</p></div>
    <a className="btn btn-primary big" href="https://ifeoluwaportfolio-ten.vercel.app/contact" target="_blank" rel="noreferrer">Start a project</a></section>
  </>
}
function RidePage(){
  const{city}=useApp();const places=PLACES.filter(p=>p.city===city);const[routeView,setRouteView]=useState(null)
  return <section className="wrap section"><h1>Book a ride</h1><p className="muted">Search any place in {CITIES[city].name} — seeded places, live geocoding, real OSRM road routing, multi-stop and airport presets.</p>
  <div className="ride-grid"><BookingPanel onRoute={setRouteView}/><RideMap city={city} from={routeView?.from||places[0]} to={routeView?.to||places[1]} stops={routeView?.stops||[]} coords={routeView?.coords} height={560}/></div></section>
}

function TripPage(){
  const{setTrips,setWallet,setPoints,toast,user}=useApp();const nav=useNavigate()
  const[livePos,setLivePos]=useState(null);const[emailing,setEmailing]=useState(false)
  const data=useMemo(()=>{try{return JSON.parse(sessionStorage.getItem('sr-active-trip'))}catch{return null}},[])
  const[stage,setStage]=useState('matching');const[progress,setProgress]=useState(0);const[rating,setRating]=useState(0);const[tip,setTip]=useState(0);const[done,setDone]=useState(false)
  const[chat,setChat]=useState([{from:'driver',text:'Hello! I am on my way to your pickup point.'}]);const[chatText,setChatText]=useState('')
  const sendChat=t=>{const text=(t||chatText).trim();if(!text)return;setChat(c=>[...c,{from:'rider',text}]);setChatText('')
    setTimeout(()=>setChat(c=>[...c,{from:'driver',text:'Noted, thank you. See you shortly 👍'}]),1200)}
  useEffect(()=>{if(!data)return;return subscribeDriverLocation('demo-driver',p=>setLivePos([p.lat,p.lng]))},[data])
  const driver=useMemo(()=>{if(!data)return DRIVERS[0];const pool=DRIVERS.filter(d=>d.city===data.city&&d.classes.includes(data.clsId)&&d.online);return pool[0]||DRIVERS.find(d=>d.city===data.city)||DRIVERS[0]},[data])
  useEffect(()=>{if(!data)return;const t=setTimeout(()=>{setStage('arriving');toast(driver.name+' is on the way');notify('Your StackRide driver is on the way 🚗',driver.name+' · '+driver.car+' · '+driver.plate)},2600);return ()=>clearTimeout(t)},[])
  useEffect(()=>{if(stage!=='arriving'&&stage!=='intrip')return;const iv=setInterval(()=>setProgress(p=>{
    const n=p+(stage==='arriving'?4:2.2)
    if(n>=100){clearInterval(iv);if(stage==='arriving'){setStage('intrip');setProgress(0);toast('Driver arrived — trip started');notify('Driver arrived 📍','Confirm the trip PIN before entering')}else{setStage('complete');notify('Trip complete ✅','Rate your driver and view your receipt')};return 100}
    return n}),220);return ()=>clearInterval(iv)},[stage])
  if(!data)return <section className="wrap section"><h1>No active trip</h1><p className="muted">Book a ride first and your live trip will appear here.</p><Link to="/ride"><Button>Book a ride</Button></Link></section>
  const{from,to,fare,city,stats,pay,stops=[],coords=null,riders=1,paymentRef=null,paymentChannel=null}=data;const cls=CLASSES.find(c=>c.id===data.clsId)
  const lerp=(a,b,t)=>a+(b-a)*t
  const routePoint=t=>coords&&coords.length>1?coords[Math.min(coords.length-1,Math.floor(t*(coords.length-1)))]
    :[lerp(from.lat,to.lat,t),lerp(from.lng,to.lng,t)]
  const simPos=stage==='arriving'?[lerp(from.lat-0.02,from.lat,progress/100),lerp(from.lng-0.02,from.lng,progress/100)]
    :stage==='intrip'||stage==='complete'?routePoint(progress/100):null
  const carPos=livePos&&stage!=='complete'?livePos:simPos
  const eta=stage==='arriving'?Math.max(1,Math.ceil((100-progress)/25)):Math.max(1,Math.ceil(stats.mins*(100-progress)/100))
  const cancel=()=>{setTrips(t=>[{id:'SR-'+Date.now().toString().slice(-4),date:new Date().toISOString().slice(0,16).replace('T',' '),from:from.name,to:to.name,cls:cls.name,fare:0,city,status:'cancelled',driver:driver.name,rating:0},...t]);toast('Trip cancelled');nav('/ride')}
  const finish=()=>{const total=fare+tip;if(pay==='wallet')setWallet(w=>Math.max(0,w-total));setPoints(p=>p+pointsFor(fare))
    setTrips(t=>[{id:'SR-'+Date.now().toString().slice(-4),date:new Date().toISOString().slice(0,16).replace('T',' '),from:from.name,to:to.name,cls:cls.name,fare:total,city,status:'completed',driver:driver.name,rating},...t])
    setDone(true);toast('Receipt saved to trip history')}
  const share=async()=>{const payload=btoa(unescape(encodeURIComponent(JSON.stringify({from:from.name,to:to.name,driver:driver.name,car:driver.car,plate:driver.plate,cls:cls.name,stage,eta}))))
    const url=location.origin+'/shared?t='+payload
    try{if(navigator.share){await navigator.share({title:'Follow my StackRide trip',url})}else{await navigator.clipboard.writeText(url);toast('Live trip link copied — share with family')}}catch{toast(url)}}
  const sos=()=>{notify('SOS sent 🚨','Safety team notified with your live location (demo)');toast('SOS sent to safety team (demo) — live location shared with trusted contacts')}
  return <section className="wrap section"><div className="section-head"><h1>{stage==='matching'?'Finding your driver…':stage==='arriving'?'Driver on the way':stage==='intrip'?'On trip':'Trip complete'}</h1>
    <Badge tone="accent">{cls.icon} {cls.name} · {money(fare,city)}</Badge></div>
  <div className="ride-grid"><div>
    <RideMap city={city} from={from} to={to} stops={stops} coords={coords} carPos={carPos} height={480}/>
    <div className="stage-bar">{['matching','arriving','intrip','complete'].map((s,i)=><span key={s} className={['matching','arriving','intrip','complete'].indexOf(stage)>=i?'on':''}>{['Matching','Arriving','On trip','Done'][i]}</span>)}</div>
    {(stage==='arriving'||stage==='intrip')&&<><Progress value={progress}/><p className="muted">{stage==='arriving'?'Arriving in ~'+eta+' min':'ETA ~'+eta+' min · '+stats.km+' km route'}{livePos?' · 📡 live driver GPS (Supabase Realtime)':' · simulated position'}</p></>}
  </div>
  <div className="stack">
    {stage==='matching'?<Card className="matching"><div className="radar"/><h3>Matching nearby {cls.name} drivers…</h3><p className="muted">{from.name} → {to.name}</p><Button variant="danger" onClick={cancel}>Cancel request</Button></Card>
    :<Card className="driver-live"><div className="driver-head"><Avatar src={driver.photo} name={driver.name} size={64}/><div><h3>{driver.name}</h3>
      <p className="muted"><Star size={14} className="star"/> {driver.rating} · {driver.trips.toLocaleString()} trips</p>
      <p><b>{driver.car}</b> · {driver.color} · <Badge>{driver.plate}</Badge></p></div></div>
      <p className="pin-line">Trip PIN <b>4 8 2 1</b> — confirm before entering</p>
      <div className="row-gap"><Button variant="ghost" onClick={()=>toast('Calling '+driver.name+' (demo)')}><Phone size={16}/> Call</Button>
      <Button variant="ghost" onClick={share}><Share2 size={16}/> Share trip</Button>
      <Button variant="danger" onClick={sos}><Siren size={16}/> SOS</Button></div>
      <div className="chat-box" aria-label="Chat with driver"><h4><MessageCircle size={16}/> Chat with {driver.name.split(' ')[0]}</h4>
        <div className="chat-msgs">{chat.map((m,i)=><p key={i} className={'chat-msg '+m.from}>{m.text}</p>)}</div>
        <div className="row-gap slim-row">{['I am at the pickup point','Please hurry','I am wearing a blue shirt'].map(q=>
          <button key={q} className="chip" onClick={()=>sendChat(q)}>{q}</button>)}</div>
        <div className="promo-row"><Input placeholder="Message your driver…" value={chatText} onChange={e=>setChatText(e.target.value)}
          onKeyDown={e=>{if(e.key==='Enter')sendChat()}} aria-label="Message your driver"/>
        <Button onClick={()=>sendChat()}>Send</Button></div></div>
      {stage!=='complete'&&<Button variant="danger" onClick={cancel}>Cancel trip</Button>}
    </Card>}
    <Card><h3>Trip details</h3><p>📍 {from.name}<br/>⚑ {to.name}</p><p className="muted">{stats.km} km · ~{stats.mins} min · Paying by {pay==='paystack'?'Paystack ('+(paymentChannel||'verified')+')':pay}
    {stops.length>0&&<> · {stops.length} stop{stops.length>1?'s':''}: {stops.map(x=>x.name).join(', ')}</>}
    {riders>1&&<> · Split {riders} ways: {money(Math.ceil(fare/riders),city)} each</>}</p>
    {paymentRef&&<p className="muted small">Payment reference: <b>{paymentRef}</b></p>}
    <div className="row-gap"><Link to="/safety"><Button variant="ghost"><Siren size={16}/> Safety</Button></Link>
    <Button variant="ghost" onClick={share}><Share2 size={16}/> Share live trip</Button></div></Card>
    {stage==='complete'&&!done&&<Card className="receipt"><h3>Receipt</h3>
      <div className="mini-row"><span>{cls.name} fare</span><b>{money(fare,city)}</b></div>
      <div className="mini-row"><span>Tip for {driver.name.split(' ')[0]}</span><span className="row-gap">{[0,500,1000,2000].map(t=><button key={t} className={'chip '+(tip===t?'on':'')} onClick={()=>setTip(t)}>{t===0?'None':money(t,city)}</button>)}</span></div>
      <div className="mini-row total"><span>Total ({pay})</span><b>{money(fare+tip,city)}</b></div>
      {riders>1&&<div className="mini-row"><span>Per rider ({riders} split)</span><b>{money(Math.ceil((fare+tip)/riders),city)}</b></div>}
      <div className="mini-row"><span>🌱 Carbon saved vs solo car</span><b>{carbonSaved(stats.km,cls.id)} kg CO₂</b></div>
      <div className="mini-row"><span>⭐ Loyalty points earned</span><b>+{pointsFor(fare)} pts</b></div>
      {paymentRef&&<div className="mini-row"><span>Paystack reference</span><b>{paymentRef}</b></div>}
      <Label>Rate your driver</Label><Stars value={rating} onRate={setRating}/>
      <Button className="big" onClick={finish}>Pay & save receipt</Button></Card>}
    {done&&<Card className="receipt"><Check size={28} className="ok-icon"/><h3>Thanks for riding StackRide</h3>
      <p className="muted">Receipt saved. {rating?('You rated '+rating+'★.'):''}</p>
      <div className="row-gap"><Link to="/history"><Button>View history</Button></Link><Link to="/ride"><Button variant="ghost">Book another</Button></Link>
      <Button variant="ghost" disabled={emailing} onClick={async()=>{const to=user?.email;if(!to||to.endsWith('.demo'))return toast('Sign in with a real email to receive receipts')
        setEmailing(true);const r=await emailReceipt({to,subject:'Your StackRide receipt — '+from.name+' → '+to.name,
        text:'StackRide receipt: '+from.name+' to '+to.name+', '+cls.name+', total '+money(fare+tip,city)+(paymentRef?', ref '+paymentRef:'')+'. Thanks for riding!',
        html:'<h2>StackRide receipt</h2><p>'+from.name+' → '+to.name+'</p><p>'+cls.name+' · <b>'+money(fare+tip,city)+'</b>'+(paymentRef?' · Ref '+paymentRef:'')+'</p><p>Thanks for riding StackRide.</p>'})
        setEmailing(false);toast(r.configured?'Receipt emailed via '+r.provider+' ✓':r.message)}}>{emailing?'Sending…':'📧 Email receipt'}</Button></div></Card>}
  </div></div></section>
}

function History(){
  const{trips,city,points,favRoutes,setFavRoutes,toast}=useApp();const[filter,setFilter]=useState('all');const[q,setQ]=useState('')
  const list=trips.filter(t=>(filter==='all'||t.status===filter||(filter==='favourites'&&favRoutes.some(f=>f.fromName===t.from&&f.toName===t.to)))&&(t.from+t.to+t.driver).toLowerCase().includes(q.toLowerCase()))
  const carbonTotal=trips.filter(t=>t.status==='completed').reduce((a,t)=>a+carbonSaved(10,t.cls==='StackBike'?'bike':'economy'),0).toFixed(1)
  const toggleFav=t=>{const has=favRoutes.some(f=>f.fromName===t.from&&f.toName===t.to)
    if(has){setFavRoutes(f=>f.filter(x=>!(x.fromName===t.from&&x.toName===t.to)));toast('Removed from favourites')}
    else{const a=PLACES.find(x=>x.name===t.from),b=PLACES.find(x=>x.name===t.to)
      setFavRoutes(f=>[{fromId:a?.id,toId:b?.id,fromName:t.from,toName:t.to,city:t.city},...f].slice(0,6));toast('Route favourited ⭐ One-tap rebook in booking')}}
  return <section className="wrap section"><h1>Trip history</h1>
  <div className="grid3 history-stats"><Card className="stat"><p className="muted">⭐ Loyalty points</p><h2>{points.toLocaleString()}</h2><small>500 pts = ₦500 credit</small></Card>
  <Card className="stat"><p className="muted">🌱 Carbon saved (est.)</p><h2>{carbonTotal} kg</h2><small>vs solo petrol car</small></Card>
  <Card className="stat"><p className="muted">⭐ Favourite routes</p><h2>{favRoutes.length}</h2><small>One-tap rebook</small></Card></div>
  <div className="toolbar"><Tabs tabs={[{id:'all',label:'All'},{id:'completed',label:'Completed'},{id:'cancelled',label:'Cancelled'},{id:'favourites',label:'⭐ Favourites'}]} value={filter} onChange={setFilter}/>
  <div className="search-row slim"><Search size={16}/><input className="input bare" placeholder="Search trips…" value={q} onChange={e=>setQ(e.target.value)} aria-label="Search trips"/></div></div>
  <div className="stack">{list.map(t=><Card key={t.id} className="trip-row"><div><b>{t.from} → {t.to}</b>
    <p className="muted">{t.date} · {t.cls} · {t.driver} · {t.id}</p>{t.rating>0&&<Stars value={t.rating}/>}</div>
    <div className="trip-side"><b>{t.fare?money(t.fare,t.city):'—'}</b><Badge tone={t.status==='completed'?'ok':'warn'}>{t.status}</Badge>
    <span className="row-gap slim-row"><button className="swap" onClick={()=>toggleFav(t)}>{favRoutes.some(f=>f.fromName===t.from&&f.toName===t.to)?'⭐ Favourited':'☆ Favourite'}</button>
    <Link to="/ride" className="rebook">Rebook</Link></span></div></Card>)}
  {!list.length&&<Card className="empty"><HistoryIcon size={32}/><h3>No trips found</h3><p className="muted">Completed and cancelled trips will show here.</p></Card>}</div></section>
}

function Wallet(){
  const{wallet,setWallet,city,toast,user,points,setPoints,payments,setPayments,promo,setPromo}=useApp()
  const[amount,setAmount]=useState(5000);const[custom,setCustom]=useState('');const[paying,setPaying]=useState(false)
  const topUp=async()=>{const amt=custom?parseInt(custom,10):amount
    if(!amt||amt<100)return toast('Enter a top-up amount of at least ₦100')
    setPaying(true)
    try{const rec=await payWithPaystack({email:user?.email,amountNgn:amt,purpose:'wallet',metadata:{city}})
      setWallet(w=>w+amt);setPayments(p=>[rec,...p]);setCustom('')
      toast('Wallet credited '+money(amt,'lagos')+' ✓ Ref '+rec.reference);notify('Wallet topped up 💳',money(amt,'lagos')+' added · '+rec.reference)}
    catch(e){toast(e.message)}
    setPaying(false)}
  const redeem=()=>{if(points<500)return toast('You need 500 points to redeem ₦500 — ride more to earn')
    setPoints(p=>p-500);setWallet(w=>w+500);toast('500 points redeemed → ₦500 wallet credit ✓')}
  return <section className="wrap section"><h1>Wallet & payments</h1><div className="grid2">
  <Card className="wallet-card"><p className="muted">StackRide balance</p><h2>{money(wallet,city)}</h2>
    <p className="muted">Use balance for faster checkout. Demo balance — top-ups run through Paystack {paystackTestMode?'test mode (no real money)':'checkout'}.</p>
    <Label>Top up amount (₦)</Label><div className="row-gap">{[2000,5000,10000,20000].map(a=><button key={a} className={'chip '+(amount===a&&!custom?'on':'')} onClick={()=>{setAmount(a);setCustom('')}}>{money(a,'lagos')}</button>)}</div>
    <Input type="number" min="100" placeholder="Or enter custom amount ₦" value={custom} onChange={e=>setCustom(e.target.value)} aria-label="Custom top-up amount"/>
    <Button className="big" onClick={topUp} disabled={paying}>{paying?'Opening Paystack…':'Top up with Paystack · '+money(custom?parseInt(custom,10)||0:amount,'lagos')}</Button>
    <p className="muted small">{paystackConfigured
      ?'💳 Card, bank transfer, USSD, bank, QR, mobile money & EFT. Balance is credited only after server-side verification of amount + currency.'
      :'⚠️ Paystack not configured yet — add VITE_PAYSTACK_PUBLIC_KEY (pk_test_…) + PAYSTACK_SECRET_KEY in Vercel and redeploy.'}</p>
    <div className="mini-row"><span>⭐ Loyalty points</span><b>{points.toLocaleString()} pts</b></div>
    <p className="muted small">Earn 1 pt per ₦100 of fare. 500 pts = ₦500 wallet credit.</p>
    <Button variant="ghost" onClick={redeem}>Redeem 500 pts → ₦500</Button></Card>
  <div className="stack"><Card><h3>Payment methods</h3>
    {[['💳','Paystack checkout','Card · transfer · USSD · QR · mobile money'],['👛','StackRide wallet',money(wallet,city)+' balance'],['💵','Cash','Pay driver directly']].map(([i,t,d])=>
    <div key={t} className="mini-row"><span>{i} <b>{t}</b><small>{d}</small></span><Badge tone="ok">Active</Badge></div>)}
    <Button variant="ghost" onClick={()=>enableNotifications(toast)}><Bell size={16}/> Enable payment notifications</Button></Card>
  <Card><h3>Payment history</h3>
    {payments.length?payments.slice(0,8).map(p=><div key={p.reference} className="mini-row">
      <span><b>{p.purpose==='wallet'?'Wallet top-up':'Ride fare'} · {money(p.amountNgn,'lagos')}</b>
      <small>{p.reference} · {p.channel} · {new Date(p.paidAt).toLocaleString()}{p.testMode?' · test mode':''}</small></span>
      <Badge tone="ok">{p.status}</Badge></div>)
    :<p className="muted">No Paystack payments yet — top up or pay for a ride and the verified receipt lands here.</p>}</Card>
  <Card><h3>Promos</h3>{PROMOS.map(p=><div key={p.code} className="mini-row"><span><b>{p.code}</b><small>{p.desc}</small></span>
    <Button variant="ghost" onClick={()=>{setPromo(p);toast(p.code+' applied — book your ride')}}>Apply</Button></div>)}
    {promo&&<p className="promo-on"><Tag size={14}/> {promo.code} active on next booking</p>}</Card></div>
  </div></section>
}

function Saved(){
  const{saved,setSaved,city,toast}=useApp();const[label,setLabel]=useState('');const[placeId,setPlaceId]=useState(PLACES.find(p=>p.city===city)?.id)
  useEffect(()=>setPlaceId(PLACES.find(p=>p.city===city)?.id),[city])
  return <section className="wrap section"><h1>Saved places</h1><div className="grid2">
  <div className="stack">{saved.map((s,i)=>{const p=PLACES.find(x=>x.id===s.placeId);return <Card key={i} className="mini-row big-row">
    <span><b>{s.label==='Home'?'🏠':s.label==='Work'?'💼':'⭐'} {s.label}</b><small>{p?p.name+' · '+p.area:s.placeId}</small></span>
    <span className="row-gap"><Link to="/ride"><Button variant="ghost">Ride there</Button></Link>
    <button aria-label="Remove saved place" onClick={()=>setSaved(x=>x.filter((_,j)=>j!==i))}><X size={16}/></button></span></Card>})}
    {!saved.length&&<Card className="empty"><Heart size={30}/><h3>No saved places</h3></Card>}</div>
  <Card><h3>Add a place</h3><Label>Label</Label><Input placeholder="Home, Work, Gym…" value={label} onChange={e=>setLabel(e.target.value)}/>
    <Label>Place in {CITIES[city].name}</Label><select className="input" value={placeId} onChange={e=>setPlaceId(e.target.value)} aria-label="Saved place">
    {PLACES.filter(p=>p.city===city).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select>
    <Button className="big" onClick={()=>{if(!label.trim())return toast('Give it a label first');setSaved(s=>[...s,{label:label.trim(),placeId}]);setLabel('');toast('Place saved ✓')}}>Save place</Button></Card>
  </div></section>
}

function BarChart({data,labels,format}){
  const max=Math.max(...data)
  return <div className="chart">{data.map((v,i)=><div key={i} className="bar-col"><span className="bar-val">{format?format(v):v}</span>
  <div className="bar" style={{height:Math.max(8,v/max*140)+'px'}}/><span className="bar-label">{labels[i]}</span></div>)}</div>
}
function Driver(){
  const{city,toast}=useApp();const[online,setOnline]=useState(true);const[requests,setRequests]=useState([
    {id:1,from:'Lekki Phase 1',to:'Victoria Island',fare:3850,km:9.4,cls:'Economy'},
    {id:2,from:'Yaba — Tejuosho Market',to:'Ikeja City Mall',fare:6100,km:14.2,cls:'Comfort'},
    {id:3,from:'Ikoyi — Awolowo Road',to:'Murtala Muhammed Airport',fare:9800,km:21.7,cls:'StackXL'}])
  return <section className="wrap section"><div className="section-head"><h1>Driver dashboard</h1>
    <span className="online-toggle"><Badge tone={online?'ok':'warn'}>{online?'Online — receiving requests':'Offline'}</Badge>
    <Switch checked={online} onChange={v=>{setOnline(v);toast(v?'You are online':'You are offline')}} label="Online"/></span></div>
  <div className="grid4">
    {[['Today earnings',money(48250,city),'▲ 18% vs yesterday'],['Trips today','14','3 scheduled'],['Rating','4.92 ★','Last 100 trips'],['Acceptance','96%','Keep above 90%']].map(([t,v,d])=>
    <Card key={t} className="stat"><p className="muted">{t}</p><h2>{v}</h2><small>{d}</small></Card>)}
  </div>
  <div className="grid2">
    <Card><h3>Earnings this week <Badge>Demo data</Badge></h3>
      <BarChart data={[32,41,38,52,61,74,48]} labels={['Mon','Tue','Wed','Thu','Fri','Sat','Sun']} format={v=>'₦'+v+'k'}/>
      <div className="mini-row"><span>Next payout</span><b>{money(214500,city)} · Friday</b></div>
      <Button variant="ghost" onClick={()=>toast('Payout details — demo')}>Payout settings</Button></Card>
    <Card><h3>{online?'Incoming requests':'Go online to receive requests'}</h3>
      {online&&requests.map(r=><div key={r.id} className="request"><div><b>{r.from} → {r.to}</b>
        <p className="muted">{r.cls} · {r.km} km · pickup 4 min</p></div><b>{money(r.fare,city)}</b>
        <div className="row-gap"><Button onClick={()=>{setRequests(x=>x.filter(y=>y.id!==r.id));toast('Request accepted — navigate to pickup (demo)')}}>Accept</Button>
        <Button variant="ghost" onClick={()=>setRequests(x=>x.filter(y=>y.id!==r.id))}>Decline</Button></div></div>)}
      {online&&!requests.length&&<p className="muted">No requests right now. New requests appear here with fare upfront.</p>}
      {!online&&<p className="muted">You are offline. Toggle online when ready to drive.</p>}</Card>
  </div>
  <DriverExtras/>
  <Card className="section"><h3>Recent trips</h3>{SEED_TRIPS.filter(t=>t.status==='completed').map(t=>
    <div key={t.id} className="mini-row"><span><b>{t.from} → {t.to}</b><small>{t.date} · {t.cls}</small></span><b>{money(t.fare,t.city)}</b></div>)}</Card>
  </section>
}
function Admin(){
  const{city}=useApp()
  return <section className="wrap section"><div className="section-head"><h1>Admin overview</h1><Badge>Demo data</Badge></div>
  <div className="grid4">{[['Rides today','1,284','▲ 12%'],['Revenue today',money(4820000,city),'▲ 9%'],['Active drivers','342','Lagos + Houston'],['Avg pickup','4.1 min','Target < 5']].map(([t,v,d])=>
    <Card key={t} className="stat"><p className="muted">{t}</p><h2>{v}</h2><small>{d}</small></Card>)}</div>
  <div className="grid2"><Card><h3>Rides by hour</h3>
    <BarChart data={[42,68,95,74,58,66,88,120,142,110,84,60]} labels={['6a','7a','8a','9a','10a','11a','12p','1p','2p','3p','4p','5p']}/></Card>
  <Card><h3>Revenue by class</h3>{CLASSES.map((c,i)=><div key={c.id}><div className="mini-row"><span>{c.icon} {c.name}</span><b>{[18,46,24,12][i]}%</b></div><Progress value={[18,46,24,12][i]*2}/></div>)}</Card></div>
  <Card className="section"><h3>Drivers</h3><div className="table-wrap"><table><thead><tr><th>Driver</th><th>City</th><th>Car</th><th>Rating</th><th>Trips</th><th>Status</th></tr></thead>
    <tbody>{DRIVERS.map(d=><tr key={d.id}><td><span className="cell-user"><Avatar src={d.photo} name={d.name} size={30}/>{d.name}</span></td>
    <td>{CITIES[d.city].name}</td><td>{d.car} · {d.plate}</td><td>★ {d.rating}</td><td>{d.trips.toLocaleString()}</td>
    <td><Badge tone={d.online?'ok':'warn'}>{d.online?'Online':'Offline'}</Badge></td></tr>)}</tbody></table></div></Card>
  <Card className="section"><h3>Recent rides</h3><div className="table-wrap"><table><thead><tr><th>ID</th><th>Route</th><th>Class</th><th>Fare</th><th>Status</th></tr></thead>
    <tbody>{SEED_TRIPS.map(t=><tr key={t.id}><td>{t.id}</td><td>{t.from} → {t.to}</td><td>{t.cls}</td><td>{t.fare?money(t.fare,t.city):'—'}</td>
    <td><Badge tone={t.status==='completed'?'ok':'warn'}>{t.status}</Badge></td></tr>)}</tbody></table></div></Card>
  </section>
}
function Pricing(){
  const{city}=useApp()
  return <section className="wrap section"><h1>Pricing</h1><p className="muted">Upfront fares in {CITIES[city].name}. Demo rates — final pricing is set with the operator.</p>
  <div className="grid4">{CLASSES.map(c=><Card key={c.id} className="class-card"><img src={c.img} alt={c.name}/><div className="pad">
    <h3>{c.icon} {c.name}</h3><p className="muted">{c.desc}</p>
    <div className="mini-row"><span>Base fare</span><b>{money(c.base,city)}</b></div>
    <div className="mini-row"><span>Per km</span><b>{money(c.perKm,city)}</b></div>
    <div className="mini-row"><span>Per minute</span><b>{money(c.perMin,city)}</b></div>
    <div className="mini-row"><span>Seats</span><b>{c.seats}</b></div>
    <Link to="/ride"><Button>Book {c.name}</Button></Link></div></Card>)}</div>
  <Card className="section"><h3>How fares work</h3><p className="muted">Fare = base + (per-km × distance) + (per-minute × time), on real OSRM road distance. Surge pricing, when active, is shown and explained before you confirm — never after. Cancellation is free before a driver is matched; a small fee may apply after.</p>
  <p className="muted">⚡ {surgeInfo(city).why}</p>
  <p className="muted">⭐ Loyalty: earn 1 point per ₦100 of fare, redeem 500 points for ₦500 wallet credit. 🌱 Every ride shows estimated CO₂ saved vs a solo petrol car. Pay by Paystack (card, transfer, USSD, QR), wallet or cash.</p></Card>
  </section>
}
function Safety(){
  const{toast}=useApp();const[contact,setContact]=useState('');const[contacts,setContacts]=useState(()=>load('sr-contacts',['Mum — +234 800 000 0000']))
  return <section className="wrap section"><h1>Safety centre</h1><div className="grid3">
  {[[Shield,'Verified drivers','ID, licence and vehicle checks before a driver goes online.'],[Share2,'Share your trip','Live tracking link for family on every ride.'],[Siren,'In-app SOS','One tap alerts support with your live location.'],[Check,'Trip PIN','Confirm your driver with a 4-digit PIN before entering.'],[Star,'Two-way ratings','Riders and drivers rate every trip.'],[Headset,'24/7 support','Safety team reachable day and night.']].map(([Icon,t,d])=>
  <Card key={t} className="feature"><Icon size={26}/><h3>{t}</h3><p className="muted">{d}</p></Card>)}</div>
  <div className="grid2 section"><Card><h3>Trusted contacts</h3>
    {contacts.map((c,i)=><div key={i} className="mini-row"><span>{c}</span><button aria-label="Remove contact" onClick={()=>setContacts(x=>x.filter((_,j)=>j!==i))}><X size={16}/></button></div>)}
    <div className="promo-row"><Input placeholder="Name — phone" value={contact} onChange={e=>setContact(e.target.value)}/>
    <Button onClick={()=>{if(!contact.trim())return;const n=[...contacts,contact.trim()];setContacts(n);save('sr-contacts',n);setContact('');toast('Trusted contact added')}}>Add</Button></div></Card>
  <Card className="sos-card"><Siren size={34}/><h3>Emergency</h3><p className="muted">Demo SOS — in the full build this alerts support and shares live location.</p>
    <Button variant="danger" className="big" onClick={()=>toast('SOS sent to safety team (demo) — stay calm, help is notified')}>Send SOS</Button></Card></div>
  </section>
}
function Support(){
  const{toast}=useApp();const[msg,setMsg]=useState('')
  return <section className="wrap section narrow"><h1>Support & FAQ</h1>
  <Accordion items={FAQS}/>
  <Card className="section"><h3>Message support</h3><textarea className="input area" rows={4} placeholder="How can we help?" value={msg} onChange={e=>setMsg(e.target.value)} aria-label="Support message"/>
  <Button onClick={()=>{if(!msg.trim())return toast('Write a message first');setMsg('');toast('Support ticket created — reply within 24h (demo)')}}>Send message</Button>
  <p className="muted small">Or WhatsApp IFE STACK: <a href="https://wa.me/2348055246808" target="_blank" rel="noreferrer">0805 524 6808</a></p></Card></section>
}
function Account(){
  const{user,setUser,toast}=useApp();const[name,setName]=useState('');const[email,setEmail]=useState('');const[pass,setPass]=useState('');const[mode,setMode]=useState('signin')
  const[profile,setProfile]=useState(()=>load('sr-profile',{name:'',phone:'',avatar:''}))
  const demoIn=()=>{const n=name.trim()||'Stack Rider';setUser({name:n,email:email||'rider@stackride.demo',avatar:profile.avatar,provider:'demo'});toast('Welcome, '+n.split(' ')[0]+' 👋')}
  const google=async()=>{if(!supabase)return toast('Google sign-in activates when Supabase env vars are added — demo sign-in works now')
    const{error}=await supabase.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+'/account'}});if(error)toast(error.message)}
  const emailAuth=async()=>{if(!supabase)return demoIn()
    const fn=mode==='signin'?supabase.auth.signInWithPassword({email,password:pass}):supabase.auth.signUp({email,password:pass})
    const{error}=await fn;if(error)toast(error.message);else toast(mode==='signin'?'Signed in ✓':'Account created — check email to confirm')}
  const onAvatar=e=>{const f=e.target.files?.[0];if(!f)return;const r=new FileReader();r.onload=()=>{const p={...profile,avatar:r.result};setProfile(p);save('sr-profile',p);if(user)setUser({...user,avatar:r.result});toast('Avatar updated ✓')};r.readAsDataURL(f)}
  return <section className="wrap section"><h1>Account</h1><div className="grid2">
  {user?<Card className="account-card"><Avatar src={user.avatar||profile.avatar} name={user.name} size={84}/>
    <h2>{user.name}</h2><p className="muted">{user.email} · {user.provider==='supabase'?'Supabase account':'Demo account'}</p>
    <Label>Profile photo</Label><input type="file" accept="image/*" onChange={onAvatar} aria-label="Upload avatar"/>
    <Label>Display name</Label><Input value={profile.name} placeholder={user.name} onChange={e=>setProfile({...profile,name:e.target.value})}/>
    <Label>Phone</Label><Input value={profile.phone} placeholder="+234…" onChange={e=>setProfile({...profile,phone:e.target.value})}/>
    <div className="row-gap"><Button onClick={()=>{save('sr-profile',profile);if(profile.name)setUser({...user,name:profile.name});toast('Profile saved ✓')}}>Save profile</Button>
    <InstallButton/>
    <Button variant="danger" onClick={async()=>{if(supabase)await supabase.auth.signOut();setUser(null);toast('Signed out')}}><LogOut size={16}/> Sign out</Button></div></Card>
  :<Card className="account-card"><h2>{mode==='signin'?'Welcome back':'Create account'}</h2>
    <p className="muted">{supabaseReady?'Real accounts via Supabase.':'Demo mode — add Supabase env vars for real accounts (schema in repo).'}</p>
    <Button variant="ghost" className="big google" onClick={google}><b>G</b> Continue with Google</Button>
    <div className="divider">or with email</div>
    <Label>Name</Label><Input value={name} onChange={e=>setName(e.target.value)} placeholder="Your name"/>
    <Label>Email</Label><Input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/>
    <Label>Password</Label><Input type="password" value={pass} onChange={e=>setPass(e.target.value)} placeholder="At least 6 characters"/>
    <Button className="big" onClick={emailAuth}>{mode==='signin'?'Sign in':'Create account'}</Button>
    <button className="link-btn" onClick={()=>setMode(mode==='signin'?'signup':'signin')}>{mode==='signin'?'New here? Create account':'Already have an account? Sign in'}</button>
    <Button variant="ghost" onClick={demoIn}>Continue as demo rider</Button></Card>}
  <div className="stack">
    <Card><h3>Quick links</h3>{[['/history','Trip history'],['/wallet','Wallet & promos'],['/saved','Saved places'],['/safety','Safety centre'],['/support','Support']].map(([to,l])=>
    <Link key={to} to={to} className="mini-row link-row"><span>{l}</span><ChevronRight size={16}/></Link>)}</Card>
    <PhoneOtp/>
    <Card><h3>Notifications</h3><p className="muted">Driver arrival, scheduled-ride reminders (30 min before), payment receipts and SOS alerts. {clientConfig.firebase?'Firebase push configured.':'Local notifications active — add Firebase env vars for real push.'}</p>
    <Button variant="ghost" onClick={()=>enableNotifications(toast)}><Bell size={16}/> Enable notifications</Button>
    <Button variant="ghost" onClick={async()=>{const r=await registerPush();toast(r.message)}}>Register push (FCM)</Button>
    <Button variant="ghost" onClick={()=>{notify('StackRide test 🔔','Notifications are working.');toast('Test notification sent (if permission granted)')}}>Send test</Button></Card>
    <Card><h3>Install StackRide</h3><p className="muted">Installable web app — full-screen booking, offline shell, Book/History home-screen shortcuts.</p>
    <InstallButton/>
    <ol className="install-steps">
      <li><b>Android / desktop Chrome:</b> tap Install above, or browser menu → Install app.</li>
      <li><b>iPhone / iPad Safari:</b> tap Share ⎙ → Add to Home Screen → Add.</li>
    </ol></Card>
  </div></div></section>
}
function SharedTrip(){
  const t=useMemo(()=>{try{return JSON.parse(decodeURIComponent(escape(atob(new URLSearchParams(location.search).get('t')||''))))}catch{return null}},[])
  if(!t)return <section className="wrap section empty"><h1>Trip link expired</h1><p className="muted">Ask your rider to share a fresh live trip link.</p><Link to="/"><Button>StackRide home</Button></Link></section>
  return <section className="wrap section narrow"><Badge tone="accent">Live trip · shared with you</Badge>
  <h1>{t.from} → {t.to}</h1>
  <Card className="stack"><div className="mini-row"><span>Driver</span><b>{t.driver}</b></div>
  <div className="mini-row"><span>Car</span><b>{t.car} · {t.plate}</b></div>
  <div className="mini-row"><span>Class</span><b>{t.cls}</b></div>
  <div className="mini-row"><span>Status</span><b>{t.stage==='intrip'?'On trip':t.stage==='complete'?'Arrived':'Driver on the way'} · ETA ~{t.eta} min</b></div>
  <p className="muted small">Shared from the StackRide concept demo. In the full build this page updates live on a map.</p>
  <Link to="/ride"><Button>Book your own ride</Button></Link></Card></section>
}

/* ---------- Real-launch integrations UI ---------- */
function Integrations(){
  const[server,setServer]=useState(null)
  useEffect(()=>{fetchIntegrationStatus().then(j=>setServer(j.server||{}))},[])
  const rows=[
    ['🗺️ Google Maps / Mapbox','Places autocomplete + Directions with live traffic (server proxy)',
      clientConfig.googleMaps||clientConfig.mapbox||server?.googleMaps||server?.mapbox,'OpenStreetMap + Nominatim + OSRM (free, active now)','VITE_GOOGLE_MAPS_API_KEY + GOOGLE_MAPS_SERVER_KEY, or VITE_MAPBOX_TOKEN + MAPBOX_TOKEN'],
    ['📱 Termii / Twilio SMS OTP','Phone verification codes for riders & drivers',
      server?.termii||server?.twilio,'Demo OTP code shown in-app (labelled)','TERMII_API_KEY + TERMII_SENDER_ID, or TWILIO_ACCOUNT_SID + TWILIO_AUTH_TOKEN + TWILIO_VERIFY_SERVICE_SID'],
    ['🔔 Firebase Cloud Messaging','Real push: driver arriving, receipts, promos',
      clientConfig.firebase,'Local browser notifications','VITE_FIREBASE_API_KEY / AUTH_DOMAIN / PROJECT_ID / MESSAGING_SENDER_ID / APP_ID / VAPID_KEY'],
    ['📡 Supabase Realtime GPS','Live driver position streamed to rider map',
      clientConfig.supabase,'Simulated driver movement','VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY, run supabase/real-launch-schema.sql'],
    ['📧 Resend / SendGrid','Email receipts after every trip',
      server?.resend||server?.sendgrid,'In-app receipt + history','RESEND_API_KEY or SENDGRID_API_KEY (+ EMAIL_FROM)'],
    ['🪪 VerifyMe / Smile ID KYC','Driver NIN / licence / BVN verification',
      server?.verifyme||server?.smileId,'Demo pending-review status','VERIFYME_API_KEY, or SMILE_PARTNER_ID + SMILE_API_KEY'],
    ['💳 Paystack split & payouts','Driver subaccounts, fare split, bank payouts',
      server?.paystack,'Demo payout queue (no money moves)','PAYSTACK_SECRET_KEY (sk_test_ first) + VITE_PAYSTACK_PUBLIC_KEY'],
  ]
  return <section className="wrap section"><h1>Integrations</h1>
  <p className="muted">Real-launch APIs are wired in and env-gated: add keys in Vercel and each one switches on — without keys the free/demo fallback keeps the app fully working. Key values are never shown here.</p>
  <div className="stack">{rows.map(([t,d,on,fallback,vars])=><Card key={t} className="mini-row big-row">
    <span><b>{t}</b><small>{d}</small><small>{on?'Live provider active':'Fallback: '+fallback}</small><small>Env: {vars}</small></span>
    <Badge tone={on?'ok':'warn'}>{server===null?'Checking…':on?'Configured ✓':'Not configured'}</Badge></Card>)}</div>
  <Card className="section"><h3>How to switch one on</h3>
  <p className="muted">Vercel → stackride → Settings → Environment Variables (Production) → add the vars above → Redeploy. Secrets (server keys) never go in chat or client code. Full per-provider setup is in the repo README.</p>
  <div className="row-gap"><Link to="/account"><Button variant="ghost">Test phone OTP</Button></Link>
  <Link to="/driver"><Button variant="ghost">Driver KYC & payout</Button></Link></div></Card></section>
}
function PhoneOtp(){
  const{toast,user,setUser}=useApp();const[phone,setPhone]=useState(load('sr-phone',''))
  const[code,setCode]=useState('');const[pinId,setPinId]=useState(null);const[demoCode,setDemoCode]=useState(null)
  const[verified,setVerified]=useState(()=>load('sr-phone-verified',false));const[busy,setBusy]=useState(false)
  const send=async()=>{if(!/^\+?\d{10,15}$/.test(phone.replace(/[^\d+]/g,'')))return toast('Enter phone with country code, e.g. +234…')
    setBusy(true);const r=await smsSend(phone);setBusy(false)
    if(r.configured&&r.pinId){setPinId(r.pinId);setDemoCode(null);toast('Code sent via '+r.provider+' 📱')}
    else if(r.demo){const c=String(Math.floor(100000+Math.random()*900000));setDemoCode(c);setPinId('demo')
      toast('Demo mode — your code is '+c+' (SMS provider not configured)')}
    else toast(r.message||'Could not send code')}
  const verify=async()=>{setBusy(true)
    const ok=pinId==='demo'?code===demoCode:(await smsVerify(phone,pinId,code)).verified
    setBusy(false)
    if(ok){setVerified(true);save('sr-phone',phone);save('sr-phone-verified',true)
      if(user)setUser({...user,phone});toast('Phone verified ✓')}
    else toast('Wrong or expired code — try again')}
  return <Card><h3>📱 Phone verification {verified&&<Badge tone="ok">Verified ✓</Badge>}</h3>
  <p className="muted">SMS OTP via Termii/Twilio when configured; labelled demo code otherwise.</p>
  <Label>Phone number</Label><Input value={phone} onChange={e=>setPhone(e.target.value)} placeholder="+234 800 000 0000" inputMode="tel"/>
  <div className="row-gap"><Button variant="ghost" onClick={send} disabled={busy}>{busy?'Sending…':'Send code'}</Button></div>
  {pinId&&<><Label>6-digit code</Label><Input value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,'').slice(0,6))} placeholder="123456" inputMode="numeric"/>
  <Button onClick={verify} disabled={busy||code.length!==6}>Verify phone</Button></>}
  </Card>
}
function DriverExtras(){
  const{city,toast}=useApp()
  const[gps,setGps]=useState(false);const[gpsMsg,setGpsMsg]=useState('')
  const[kyc,setKyc]=useState(()=>load('sr-kyc',{status:'not started'}))
  const[form,setForm]=useState({fullName:'',phone:'',idType:'nin',idNumber:'',consent:false})
  const[payForm,setPayForm]=useState({name:'',bankCode:'',accountNumber:'',amount:''})
  const[payouts,setPayouts]=useState(()=>load('sr-payouts',[]));const[busy,setBusy]=useState(false)
  useEffect(()=>{if(!gps)return;let stop=()=>{};let sim=null
    const places=PLACES.filter(p=>p.city===city);let i=0
    const push=pos=>broadcastDriverLocation({driverKey:'demo-driver',...pos,status:'online'})
      .then(ok=>setGpsMsg(ok?'📡 Broadcasting live GPS via Supabase Realtime':'GPS on — sign in + run real-launch schema to stream'))
    stop=watchGeolocation(pos=>push(pos),()=>{ // simulated fallback route
      sim=setInterval(()=>{const a=places[i%places.length],b=places[(i+1)%places.length];i++
        push({lat:(a.lat+b.lat)/2,lng:(a.lng+b.lng)/2})},4000)})
    return ()=>{stop();if(sim)clearInterval(sim)}},[gps,city])
  const submitKyc=async()=>{if(!form.consent)return toast('Tick consent first')
    setBusy(true);const r=await kycVerify(form);setBusy(false)
    const rec={status:r.status||'pending',provider:r.provider||'Demo review',reference:r.reference||'',at:new Date().toLocaleString()}
    setKyc(rec);save('sr-kyc',rec);toast(r.configured?'KYC '+rec.status+' via '+rec.provider:'Demo KYC pending review — add VERIFYME_API_KEY or SMILE keys to verify for real')}
  const submitPayout=async()=>{setBusy(true)
    const r=await paystackSplit({action:'payout',name:payForm.name,bankCode:payForm.bankCode,
      accountNumber:payForm.accountNumber,amountNgn:Number(payForm.amount),reason:'StackRide driver payout'})
    setBusy(false)
    const rec={amount:Number(payForm.amount)||0,status:r.configured?(r.status||'processing'):'queued (demo)',
      reference:r.reference||'DEMO-'+Date.now().toString(36).toUpperCase(),at:new Date().toLocaleString(),testMode:r.testMode!==false}
    const next=[rec,...payouts].slice(0,6);setPayouts(next);save('sr-payouts',next)
    toast(r.configured?'Payout '+rec.status+(r.testMode?' (Paystack test mode)':''):(r.message||'Payout queued (demo)'))}
  return <div className="grid2 section">
  <Card><h3>📡 Live GPS broadcast</h3>
    <p className="muted">Streams your position to the rider map via Supabase Realtime (real geolocation, simulated fallback).</p>
    <span className="online-toggle"><Badge tone={gps?'ok':'warn'}>{gps?'Broadcasting':'Off'}</Badge>
    <Switch checked={gps} onChange={v=>{setGps(v);toast(v?'GPS broadcast on':'GPS broadcast off')}} label="GPS"/></span>
    {gpsMsg&&<p className="muted small">{gpsMsg}</p>}</Card>
  <Card><h3>🪪 Driver KYC <Badge tone={kyc.status==='verified'?'ok':'warn'}>{kyc.status}</Badge></h3>
    <p className="muted">VerifyMe/QoreID or Smile ID when configured; demo pending review otherwise. ID numbers are sent to the provider only, never stored here.</p>
    <Label>Full legal name</Label><Input value={form.fullName} onChange={e=>setForm({...form,fullName:e.target.value})} placeholder="As on your ID"/>
    <Label>Phone</Label><Input value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})} placeholder="+234…"/>
    <Label>ID type</Label><select className="input" value={form.idType} onChange={e=>setForm({...form,idType:e.target.value})} aria-label="ID type">
      <option value="nin">NIN</option><option value="drivers_license">Driver's licence (FRSC)</option><option value="bvn">BVN</option></select>
    <Label>ID number</Label><Input value={form.idNumber} onChange={e=>setForm({...form,idNumber:e.target.value})} placeholder="ID number"/>
    <label className="muted small"><input type="checkbox" checked={form.consent} onChange={e=>setForm({...form,consent:e.target.checked})}/> I consent to identity verification</label>
    <Button onClick={submitKyc} disabled={busy}>{busy?'Verifying…':'Verify identity'}</Button>
    {kyc.reference&&<p className="muted small">{kyc.provider} · {kyc.reference} · {kyc.at}</p>}</Card>
  <Card><h3>💳 Request payout</h3>
    <p className="muted">Paystack split/transfer to your bank. Test mode until compliance + live keys; live payouts stay blocked until explicitly enabled.</p>
    <Label>Account name</Label><Input value={payForm.name} onChange={e=>setPayForm({...payForm,name:e.target.value})} placeholder="Bank account name"/>
    <Label>Bank code</Label><Input value={payForm.bankCode} onChange={e=>setPayForm({...payForm,bankCode:e.target.value})} placeholder="e.g. 058 GTBank, 011 FirstBank"/>
    <Label>Account number</Label><Input value={payForm.accountNumber} onChange={e=>setPayForm({...payForm,accountNumber:e.target.value.replace(/\D/g,'').slice(0,10)})} placeholder="10 digits" inputMode="numeric"/>
    <Label>Amount (₦)</Label><Input type="number" value={payForm.amount} onChange={e=>setPayForm({...payForm,amount:e.target.value})} placeholder="214500"/>
    <Button onClick={submitPayout} disabled={busy}>{busy?'Processing…':'Request payout'}</Button>
    {payouts.map((x,i)=><div key={i} className="mini-row"><span><b>{money(x.amount,'lagos')}</b><small>{x.reference} · {x.at}{x.testMode?' · test mode':''}</small></span><Badge tone="warn">{x.status}</Badge></div>)}</Card>
  <Card><h3>🔀 Fare split setup</h3>
    <p className="muted">Driver subaccounts + percentage splits are ready in <code>api/paystack-split.js</code> (create-subaccount / create-split). Platform keeps its commission, driver share settles to their bank automatically once live compliance is approved.</p>
    <Link to="/integrations"><Button variant="ghost">Integration status</Button></Link></Card>
  </div>
}

function NotFound(){return <section className="wrap section empty"><h1>404 — wrong turn</h1><p className="muted">This page is not on the route.</p><Link to="/"><Button>Back home</Button></Link></section>}

export default function App(){
  useEffect(()=>{window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();window.__srInstall=e;window.dispatchEvent(new Event('sr-install-ready'))})
    if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{})},[])
  return <Provider><BrowserRouter><ScrollTop/><Layout><Routes>
    <Route path="/" element={<Home/>}/><Route path="/ride" element={<RidePage/>}/><Route path="/trip" element={<TripPage/>}/>
    <Route path="/history" element={<History/>}/><Route path="/wallet" element={<Wallet/>}/><Route path="/saved" element={<Saved/>}/>
    <Route path="/shared" element={<SharedTrip/>}/><Route path="/driver" element={<Driver/>}/><Route path="/admin" element={<Admin/>}/><Route path="/pricing" element={<Pricing/>}/>
    <Route path="/safety" element={<Safety/>}/><Route path="/support" element={<Support/>}/><Route path="/account" element={<Account/>}/><Route path="/integrations" element={<Integrations/>}/>
    <Route path="*" element={<NotFound/>}/>
  </Routes></Layout></BrowserRouter></Provider>
}
