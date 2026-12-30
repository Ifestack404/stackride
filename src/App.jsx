import React,{useEffect,useMemo,useRef,useState,Suspense,lazy} from 'react'
import {BrowserRouter,Routes,Route,Navigate,Link,NavLink,useNavigate,useLocation} from 'react-router-dom'
import {Car,MapPin,Navigation,Clock,Wallet as WalletIcon,History as HistoryIcon,Shield,Star,Phone,MessageCircle,Share2,X,Menu,Sun,Moon,Home as HomeIcon,User,LayoutDashboard,BarChart3,Tag,Heart,Calendar,Search,ChevronRight,Check,Bell,LogOut,Download,CircleDollarSign,Route as RouteIcon,Headset,Siren} from 'lucide-react'
import {CITIES,PLACES,CLASSES,DRIVERS,PROMOS,SEED_TRIPS,FAQS,routeStats,fareFor,money} from './data.js'
import {Button,Badge,Card,Input,Label,Switch,Tabs,Progress,Avatar,Accordion,Dialog,Toasts,Stars} from './ui.jsx'
import {getSupabase,supabaseReady,fetchProfileRole,syncProfileRole} from './supabase.js'
import {payWithPaystack,paystackConfigured,paystackTestMode} from './payments.js'
import {mapsConfigured,mapsPlaces,mapsDirections,emailReceipt,subscribeDriverLocation} from './integrations.js'
import {load,save,Ctx,useApp,carbonSaved,pointsFor,surgeInfo,osrmRoute,notify,InstallButton,ROLES,normalizeRole,roleLabel,savedRole,persistRole} from './shared.jsx'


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
  useEffect(()=>{if(!supabaseReady)return;let lis
    // Resolve Rider/Driver on every session: a role chosen on the account
    // page before Google/email sign-in (sr-pending-role) wins, then the
    // saved profile role, then auth metadata, then the local choice.
    const applySession=async(supabase,u)=>{if(!u)return
      const pending=load('sr-pending-role',null)
      const profileRole=pending?null:await fetchProfileRole(supabase,u.id)
      const role=persistRole(pending||profileRole||u.user_metadata?.role||savedRole())
      if(pending){localStorage.removeItem('sr-pending-role');syncProfileRole(supabase,u,role)}
      else if(!profileRole)syncProfileRole(supabase,u,role)
      setUser(prev=>({...prev,name:u.user_metadata?.full_name||u.email,email:u.email,avatar:u.user_metadata?.avatar_url||prev?.avatar||'',provider:'supabase',role}))}
    const start=async()=>{const supabase=await getSupabase();if(!supabase)return;supabase.auth.getSession().then(({data})=>applySession(supabase,data.session?.user))
    lis=supabase.auth.onAuthStateChange((_e,s)=>{if(s?.user)applySession(supabase,s.user)}).data}
    const idle=window.requestIdleCallback?requestIdleCallback(start,{timeout:1500}):setTimeout(start,600)
    return ()=>{window.cancelIdleCallback?cancelIdleCallback(idle):clearTimeout(idle);lis?.subscription.unsubscribe()}},[])
  return <Ctx.Provider value={{theme,setTheme,city,setCity,user,setUser,trips,setTrips,wallet,setWallet,saved,setSaved,scheduled,setScheduled,promo,setPromo,points,setPoints,favRoutes,setFavRoutes,payments,setPayments,toast}}>{children}<Toasts items={toasts}/></Ctx.Provider>
}

function ScrollTop(){const{pathname}=useLocation();useEffect(()=>window.scrollTo(0,0),[pathname]);return null}

function Header(){
  const{theme,setTheme,city,setCity,user}=useApp();const[open,setOpen]=useState(false)
  const links=[['/','Home'],['/ride','Book a ride'],['/history','Trips'],['/wallet','Wallet'],['/pricing','Pricing'],['/driver','Drive'],['/admin','Admin']]
  return <header className="header"><div className="wrap header-in">
    <Link to="/" className="logo"><span className="logo-mark">S</span>Stack<b>Ride</b></Link>
    <nav className="nav">{links.map(([to,l])=><NavLink key={to} to={to} className={({isActive})=>isActive?'active':''}>{l}</NavLink>)}</nav>
    <div className="header-actions">
      <div className="city-toggle" role="group" aria-label="City">{Object.values(CITIES).map(c=><button key={c.id} className={city===c.id?'on':''} onClick={()=>setCity(c.id)}>{c.name}</button>)}</div>
      <button className="icon-btn" aria-label="Toggle theme" onClick={()=>setTheme(theme==='dark'?'light':'dark')}>{theme==='dark'?<Sun size={18}/>:<Moon size={18}/>}</button>
      {user?<Link to="/account" className="user-chip"><Avatar src={user.avatar} name={user.name} size={30}/><span>{String(user.name).split(' ')[0]}</span><Badge tone={normalizeRole(user.role)==='driver'?'accent':'ok'}>{ROLES[normalizeRole(user.role)].icon} {roleLabel(user.role)}</Badge></Link>
      :<Link to="/account"><Button>Sign in</Button></Link>}
      <button className="icon-btn burger" aria-label="Menu" onClick={()=>setOpen(!open)}>{open?<X size={20}/>:<Menu size={20}/>}</button>
    </div>
  </div>
  {open&&<nav className="mobile-nav">{links.map(([to,l])=><NavLink key={to} to={to} onClick={()=>setOpen(false)}>{l}</NavLink>)}<NavLink to="/saved" onClick={()=>setOpen(false)}>Saved places</NavLink><NavLink to="/safety" onClick={()=>setOpen(false)}>Safety</NavLink><NavLink to="/support" onClick={()=>setOpen(false)}>Support</NavLink><NavLink to="/account" onClick={()=>setOpen(false)}>Account</NavLink></nav>}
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
      <div><h4>Trust</h4><Link to="/safety">Safety</Link><Link to="/support">Support & FAQ</Link><Link to="/account">Account</Link></div>
      <div><h4>Want an app like this?</h4><p>IFE STACK builds MVPs, web apps and automations.</p><a className="btn btn-primary" href="https://ifeoluwaportfolio-ten.vercel.app/contact" target="_blank" rel="noreferrer">Hire IFE STACK</a>
      <a className="btn btn-ghost" href="https://wa.me/2348055246808" target="_blank" rel="noreferrer">WhatsApp</a><InstallButton/></div>
    </div>
    <div className="footer-base">© 2026 StackRide · Concept demo · Map © OpenStreetMap contributors</div>
  </div></footer>
}
function Layout({children}){return <><Header/><main>{children}</main><Footer/><MobileTabs/></>}
function MobileTabs(){
  const{user}=useApp();const driver=normalizeRole(user?.role)==='driver'
  const tabs=[[ '/',HomeIcon,'Home'],driver?['/driver',Car,'Drive']:['/ride',Car,'Ride'],['/history',HistoryIcon,'Trips'],['/wallet',WalletIcon,'Wallet'],['/account',User,'Account']]
  return <nav className="mobile-tabs">{tabs.map(([to,Icon,l])=><NavLink key={to} to={to} className={({isActive})=>isActive?'active':''}><Icon size={20}/><span>{l}</span></NavLink>)}</nav>
}

/* ---------- Map (Leaflet loads on demand, only when a map is near view) ---------- */
let leafletPromise=null
function loadLeaflet(){
  if(window.L)return Promise.resolve(window.L)
  if(!leafletPromise)leafletPromise=new Promise((resolve,reject)=>{
    const css=document.createElement('link');css.rel='stylesheet';css.href='https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';document.head.appendChild(css)
    const js=document.createElement('script');js.src='https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';js.async=true
    js.onload=()=>resolve(window.L);js.onerror=reject;document.head.appendChild(js)
  })
  return leafletPromise
}
function RideMap({city,from,to,stops=[],coords=null,carPos,height=420}){
  const ref=useRef(null);const mapRef=useRef(null);const layerRef=useRef(null);const carRef=useRef(null)
  const[visible,setVisible]=useState(false);const[ready,setReady]=useState(!!window.L)
  useEffect(()=>{ // defer map download until it approaches the viewport
    if(!ref.current||visible)return
    const io=new IntersectionObserver(es=>{if(es[0].isIntersecting){setVisible(true);io.disconnect()}},{rootMargin:'240px'})
    io.observe(ref.current);return ()=>io.disconnect()
  },[visible])
  useEffect(()=>{if(!visible||ready)return;let dead=false
    loadLeaflet().then(()=>{if(!dead)setReady(true)}).catch(()=>{})
    return ()=>{dead=true}},[visible,ready])
  useEffect(()=>{
    if(!ready||!window.L||!ref.current)return
    if(!mapRef.current){
      mapRef.current=window.L.map(ref.current,{scrollWheelZoom:true}).setView(CITIES[city].center,12)
      window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap contributors',maxZoom:19}).addTo(mapRef.current)
      layerRef.current=window.L.layerGroup().addTo(mapRef.current)
      setTimeout(()=>mapRef.current&&mapRef.current.invalidateSize(),60)
    }
    const map=mapRef.current,layer=layerRef.current;layer.clearLayers();carRef.current=null
    const icon=(html,cls)=>window.L.divIcon({className:'pin '+cls,html,iconSize:[34,34],iconAnchor:[17,17]})
    if(from)window.L.marker([from.lat,from.lng],{icon:icon('●','pin-from')}).addTo(layer).bindTooltip('Pickup: '+from.name)
    stops.forEach((st,i)=>window.L.marker([st.lat,st.lng],{icon:icon(String(i+1),'pin-stop')}).addTo(layer).bindTooltip('Stop '+(i+1)+': '+st.name))
    if(to)window.L.marker([to.lat,to.lng],{icon:icon('⚑','pin-to')}).addTo(layer).bindTooltip('Drop-off: '+to.name)
    if(from&&to){
      const mid={lat:(from.lat+to.lat)/2+0.012,lng:(from.lng+to.lng)/2}
      const pts=coords&&coords.length>1?coords:[[from.lat,from.lng],...stops.map(st=>[st.lat,st.lng]),[mid.lat,mid.lng],[to.lat,to.lng]]
      window.L.polyline(pts,{color:'#0b0e13',weight:9,opacity:.25}).addTo(layer)
      window.L.polyline(pts,{color:'#ffd60a',weight:5,opacity:.95}).addTo(layer)
      map.fitBounds(window.L.latLngBounds(pts).pad(0.25))
    }else{
      map.setView(CITIES[city].center,12)
      PLACES.filter(p=>p.city===city).slice(0,6).forEach(p=>window.L.circleMarker([p.lat,p.lng],{radius:5,color:'#2dd4bf',fillOpacity:.8}).addTo(layer).bindTooltip(p.name))
    }
  },[ready,city,from,to,JSON.stringify(stops.map(x=>x.id)),coords&&coords.length])
  useEffect(()=>{ // car marker moves in place — no layer redraw / refit per tick
    if(!ready||!window.L||!layerRef.current)return
    if(!carPos){if(carRef.current){carRef.current.remove();carRef.current=null}return}
    if(!carRef.current)carRef.current=window.L.marker(carPos,{icon:window.L.divIcon({className:'pin pin-car',html:'🚗',iconSize:[34,34],iconAnchor:[17,17]}),zIndexOffset:1000}).addTo(layerRef.current)
    else carRef.current.setLatLng(carPos)
  },[ready,carPos&&carPos.join(',')])
  useEffect(()=>()=>{if(mapRef.current){mapRef.current.remove();mapRef.current=null}},[])
  return <div className="map-box" style={{height}}><div ref={ref} className="map" role="img" aria-label="Ride map"/>
    {!ready&&<div className="map-skeleton skeleton" aria-busy="true"><span>🗺️ Loading map…</span></div>}</div>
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
    <div className="grid4">{CLASSES.map(c=><Card key={c.id} className="class-card"><img src={c.img} alt={c.name} loading="lazy" decoding="async" width="600" height="338"/><div className="pad"><span className="class-icon">{c.icon}</span><h3>{c.name}</h3><p className="muted">{c.desc}</p>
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
    const n=p+(stage==='arriving'?9:5)
    if(n>=100){clearInterval(iv);if(stage==='arriving'){setStage('intrip');setProgress(0);toast('Driver arrived — trip started');notify('Driver arrived 📍','Confirm the trip PIN before entering')}else{setStage('complete');notify('Trip complete ✅','Rate your driver and view your receipt')};return 100}
    return n}),500);return ()=>clearInterval(iv)},[stage])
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

/* ---------- Lazy pages: stale-chunk proof ----------
   After a deploy, an already-open tab (or the SW shell) can reference the
   previous hashed pages chunk. That request 404s / returns HTML, the dynamic
   import throws, and without a boundary React unmounts everything -> black
   screen until a manual reload. Defences: retry once, auto-reload once on a
   chunk error, ErrorBoundary fallback, hover/touch preload. */
const CHUNK_RE=/dynamically imported module|Importing a module script failed|ChunkLoadError|Loading chunk|Failed to fetch|MIME type/i
const isChunkError=e=>CHUNK_RE.test(String(e&&e.message||e||''))
function autoReloadOnce(){
  try{const last=+sessionStorage.getItem('sr-chunk-reload')||0
    if(Date.now()-last<60000)return false
    sessionStorage.setItem('sr-chunk-reload',String(Date.now()))}catch(e){}
  window.location.reload();return true
}
let pagesPromise=null
function loadPages(){
  if(!pagesPromise)pagesPromise=import('./pages.jsx').catch(err=>{pagesPromise=null;throw err})
  return pagesPromise
}
const preloadPages=()=>{loadPages().catch(()=>{})} // warm the chunk on hover/touch
const lazyPage=n=>lazy(async()=>{
  try{const m=await loadPages();return{default:m[n]}}
  catch(err){
    await new Promise(r=>setTimeout(r,600)) // one retry for a flaky network
    try{const m=await loadPages();return{default:m[n]}}
    catch(err2){if(isChunkError(err2))autoReloadOnce();throw err2}
  }
})
const History=lazyPage('History'),Wallet=lazyPage('Wallet'),Saved=lazyPage('Saved'),Driver=lazyPage('Driver'),Admin=lazyPage('Admin'),Pricing=lazyPage('Pricing'),Safety=lazyPage('Safety'),Support=lazyPage('Support'),Account=lazyPage('Account'),SharedTrip=lazyPage('SharedTrip'),NotFound=lazyPage('NotFound')
const PageFallback=()=><section className="wrap section page-fallback" aria-busy="true" role="status">
  <div className="loading-row"><span className="spinner" aria-hidden="true"/><b>Loading page…</b></div>
  <div className="skeleton" style={{height:34,maxWidth:320,marginBottom:16}}/>
  <div className="skeleton" style={{height:220}}/></section>
class ErrorBoundary extends React.Component{
  constructor(props){super(props);this.state={error:null,reloading:false}}
  static getDerivedStateFromError(error){return{error}}
  componentDidCatch(error){
    if(isChunkError(error)&&autoReloadOnce())this.setState({reloading:true})
  }
  render(){
    if(!this.state.error)return this.props.children
    return <section className="wrap section"><Card className="error-card" role="alert">
      <h2>{this.state.reloading?'Updating to the latest version…':'This page no load'}</h2>
      <p className="muted">{this.state.reloading
        ?'A new version of StackRide just deployed. Refreshing automatically — one second.'
        :'Something went wrong loading this page. A reload usually fixes it, especially right after an update.'}</p>
      <div className="row-gap">
        <Button onClick={()=>window.location.reload()}>Reload page</Button>
        <a className="btn btn-ghost" href="/">Go home</a>
      </div></Card></section>
  }
}
function RouteBoundary({children}){
  const{pathname}=useLocation() // key resets the boundary on navigation
  return <ErrorBoundary key={pathname}>{children}</ErrorBoundary>
}
export default function App(){
  const[updateReady,setUpdateReady]=useState(false)
  const waitingRef=useRef(null)
  useEffect(()=>{window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();window.__srInstall=e;window.dispatchEvent(new Event('sr-install-ready'))})
    // Vite fires this when a preloaded chunk is gone after a deploy.
    const onPreloadError=e=>{e.preventDefault();autoReloadOnce()}
    window.addEventListener('vite:preloadError',onPreloadError)
    // Preload the lazy pages chunk when a nav link is hovered/touched/focused.
    const LAZY=['/history','/wallet','/saved','/driver','/admin','/pricing','/safety','/support','/account','/profile','/shared']
    const warm=e=>{const a=e.target.closest&&e.target.closest('a[href^="/"]')
      if(a&&LAZY.some(r=>a.getAttribute('href')===r||a.getAttribute('href').startsWith(r+'?')))preloadPages()}
    document.addEventListener('pointerover',warm,{passive:true})
    document.addEventListener('touchstart',warm,{passive:true})
    document.addEventListener('focusin',warm)
    let reg=null
    if('serviceWorker' in navigator){
      const register=()=>navigator.serviceWorker.register('/sw.js').then(r=>{
        reg=r
        if(r.waiting&&navigator.serviceWorker.controller){waitingRef.current=r.waiting;setUpdateReady(true)}
        r.addEventListener('updatefound',()=>{const w=r.installing;if(!w)return
          w.addEventListener('statechange',()=>{
            if(w.state==='installed'&&navigator.serviceWorker.controller){waitingRef.current=w;setUpdateReady(true)}})})
      }).catch(()=>{})
      window.requestIdleCallback?requestIdleCallback(register,{timeout:3000}):setTimeout(register,1200)
    }
    const checkUpdate=()=>{if(document.visibilityState==='visible'&&reg)reg.update().catch(()=>{})}
    document.addEventListener('visibilitychange',checkUpdate)
    return ()=>{window.removeEventListener('vite:preloadError',onPreloadError)
      document.removeEventListener('pointerover',warm);document.removeEventListener('touchstart',warm)
      document.removeEventListener('focusin',warm);document.removeEventListener('visibilitychange',checkUpdate)}},[])
  const applyUpdate=()=>{
    const w=waitingRef.current
    if(w){let done=false;const go=()=>{if(!done){done=true;window.location.reload()}}
      navigator.serviceWorker.addEventListener('controllerchange',go,{once:true})
      w.postMessage({type:'SKIP_WAITING'});setTimeout(go,1200)}
    else window.location.reload()
  }
  return <Provider><BrowserRouter><ScrollTop/><Layout><RouteBoundary><Suspense fallback={<PageFallback/>}><Routes>
    <Route path="/" element={<Home/>}/><Route path="/ride" element={<RidePage/>}/><Route path="/trip" element={<TripPage/>}/>
    <Route path="/history" element={<History/>}/><Route path="/wallet" element={<Wallet/>}/><Route path="/saved" element={<Saved/>}/>
    <Route path="/shared" element={<SharedTrip/>}/><Route path="/driver" element={<Driver/>}/><Route path="/admin" element={<Admin/>}/><Route path="/pricing" element={<Pricing/>}/>
    <Route path="/safety" element={<Safety/>}/><Route path="/support" element={<Support/>}/><Route path="/account" element={<Account/>}/><Route path="/profile" element={<Account/>}/><Route path="/integrations" element={<Navigate to="/" replace/>}/>
    <Route path="*" element={<NotFound/>}/>
  </Routes></Suspense></RouteBoundary></Layout>
  {updateReady&&<div className="update-banner" role="status"><span>🚀 New StackRide version available</span>
    <Button onClick={applyUpdate}>Refresh</Button>
    <button className="icon-btn" aria-label="Dismiss update" onClick={()=>setUpdateReady(false)}><X size={16}/></button></div>}
  </BrowserRouter></Provider>
}
