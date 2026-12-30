import React,{useEffect,useMemo,useRef,useState} from 'react'
import {Link,useNavigate} from 'react-router-dom'
import {Car,Shield,Star,Share2,X,Search,ChevronRight,Check,Bell,LogOut,Tag,Heart,Headset,Siren,History as HistoryIcon,User} from 'lucide-react'
import {CITIES,PLACES,CLASSES,DRIVERS,PROMOS,SEED_TRIPS,FAQS,routeStats,fareFor,money} from './data.js'
import {Button,Badge,Card,Input,Label,Switch,Tabs,Progress,Avatar,Accordion,Dialog,Stars} from './ui.jsx'
import {getSupabase,supabaseReady,fetchProfileRole,syncProfileRole} from './supabase.js'
import {payWithPaystack,paystackConfigured,paystackTestMode} from './payments.js'
import {clientConfig,smsSend,smsVerify,kycVerify,paystackSplit,registerPush,broadcastDriverLocation,watchGeolocation} from './integrations.js'
import {useApp,load,save,carbonSaved,notify,enableNotifications,InstallButton,surgeInfo,ROLES,normalizeRole,roleLabel,savedRole,persistRole} from './shared.jsx'
export function History(){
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

export function Wallet(){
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

export function Saved(){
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
export function Driver(){
  const{city,toast,user}=useApp();const[online,setOnline]=useState(true);const[requests,setRequests]=useState([
    {id:1,from:'Lekki Phase 1',to:'Victoria Island',fare:3850,km:9.4,cls:'Economy'},
    {id:2,from:'Yaba — Tejuosho Market',to:'Ikeja City Mall',fare:6100,km:14.2,cls:'Comfort'},
    {id:3,from:'Ikoyi — Awolowo Road',to:'Murtala Muhammed Airport',fare:9800,km:21.7,cls:'StackXL'}])
  return <section className="wrap section"><div className="section-head"><h1>Driver dashboard</h1>
    <span className="online-toggle"><Badge tone={online?'ok':'warn'}>{online?'Online — receiving requests':'Offline'}</Badge>
    <Switch checked={online} onChange={v=>{setOnline(v);toast(v?'You are online':'You are offline')}} label="Online"/></span></div>
  {normalizeRole(user?.role)==='driver'
    ?<Card className="role-banner"><b>🚗 Driver account</b><span className="muted">Finish onboarding: verify KYC below, broadcast GPS, then go online to receive requests.</span><a href="#driver-kyc"><Button variant="ghost">Complete KYC</Button></a></Card>
    :<Card className="role-banner"><b>Want to drive?</b><span className="muted">Switch your account type to Driver on the Account page to earn with StackRide.</span><Link to="/account"><Button variant="ghost">Switch to Driver</Button></Link></Card>}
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
export function Admin(){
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
export function Pricing(){
  const{city}=useApp()
  return <section className="wrap section"><h1>Pricing</h1><p className="muted">Upfront fares in {CITIES[city].name}. Demo rates — final pricing is set with the operator.</p>
  <div className="grid4">{CLASSES.map(c=><Card key={c.id} className="class-card"><img src={c.img} alt={c.name} loading="lazy" decoding="async" width="600" height="338"/><div className="pad">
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
export function Safety(){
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
export function Support(){
  const{toast}=useApp();const[msg,setMsg]=useState('')
  return <section className="wrap section narrow"><h1>Support & FAQ</h1>
  <Accordion items={FAQS}/>
  <Card className="section"><h3>Message support</h3><textarea className="input area" rows={4} placeholder="How can we help?" value={msg} onChange={e=>setMsg(e.target.value)} aria-label="Support message"/>
  <Button onClick={()=>{if(!msg.trim())return toast('Write a message first');setMsg('');toast('Support ticket created — reply within 24h (demo)')}}>Send message</Button>
  <p className="muted small">Or WhatsApp IFE STACK: <a href="https://wa.me/2348055246808" target="_blank" rel="noreferrer">0805 524 6808</a></p></Card></section>
}
export function RolePicker({value,onChange,legend='I am joining as'}){
  return <div className="role-picker">
    <Label>{legend}</Label>
    <div className="role-grid" role="radiogroup" aria-label="Account type: Rider or Driver">
      {Object.values(ROLES).map(r=><button key={r.id} type="button" role="radio" aria-checked={value===r.id}
        className={'role-card '+(value===r.id?'on':'')} onClick={()=>onChange(r.id)}>
        <span className="role-icon" aria-hidden="true">{r.id==='driver'?<Car size={26}/>:<User size={26}/>}</span>
        <b>{r.icon} {r.label}</b><small>{r.tagline}</small><p>{r.desc}</p>
        {value===r.id&&<span className="role-check"><Check size={14}/> Selected</span>}
      </button>)}
    </div>
  </div>
}
export function Account(){
  const{user,setUser,toast}=useApp();const nav=useNavigate()
  const[name,setName]=useState('');const[email,setEmail]=useState('');const[pass,setPass]=useState('');const[mode,setMode]=useState('signup')
  const[role,setRole]=useState(()=>normalizeRole(user?.role||savedRole()))
  const[profile,setProfile]=useState(()=>load('sr-profile',{name:'',phone:'',avatar:''}))
  useEffect(()=>{if(user?.role)setRole(normalizeRole(user.role))},[user?.role])
  const chooseRole=r=>{const next=persistRole(r);setRole(next);save('sr-pending-role',next)}
  const goHome=r=>nav(ROLES[normalizeRole(r)].home)
  const demoIn=()=>{const r=persistRole(role);const n=name.trim()||(r==='driver'?'Stack Driver':'Stack Rider')
    setUser({name:n,email:email||r+'@stackride.demo',avatar:profile.avatar,provider:'demo',role:r})
    toast('Welcome, '+n.split(' ')[0]+' 👋 '+roleLabel(r)+' account');goHome(r)}
  const google=async()=>{const r=persistRole(role);save('sr-pending-role',r) // preserved across the OAuth redirect
    const supabase=await getSupabase();if(!supabase)return toast('Google sign-in activates when Supabase env vars are added — demo sign-in works now')
    const{error}=await supabase.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+'/account',queryParams:{prompt:'select_account'}}})
    if(error)toast(error.message)}
  const emailAuth=async()=>{const r=persistRole(role);save('sr-pending-role',r)
    const supabase=await getSupabase();if(!supabase)return demoIn()
    if(mode==='signup'){
      const{data,error}=await supabase.auth.signUp({email,password:pass,options:{data:{role:r,full_name:name.trim()||undefined},emailRedirectTo:location.origin+'/account'}})
      if(error)return toast(error.message)
      if(data.session?.user){await syncProfileRole(supabase,data.session.user,r);localStorage.removeItem('sr-pending-role')
        toast(roleLabel(r)+' account created ✓');goHome(r)}
      else toast(roleLabel(r)+' account created — check email to confirm, your role is saved')
    }else{
      const{data,error}=await supabase.auth.signInWithPassword({email,password:pass})
      if(error)return toast(error.message)
      const saved=await fetchProfileRole(supabase,data.user.id)
      const finalRole=persistRole(saved||data.user.user_metadata?.role||r)
      if(!saved)await syncProfileRole(supabase,data.user,finalRole)
      localStorage.removeItem('sr-pending-role');toast('Signed in as '+roleLabel(finalRole)+' ✓');goHome(finalRole)
    }}
  const switchRole=async r=>{const next=persistRole(r);setRole(next)
    const p={...profile,role:next};setProfile(p);save('sr-profile',p)
    if(user)setUser({...user,role:next})
    const supabase=await getSupabase()
    if(supabase&&user?.provider==='supabase'){const{data}=await supabase.auth.getSession()
      if(data.session?.user)await syncProfileRole(supabase,data.session.user,next)}
    toast('Account type: '+roleLabel(next)+' ✓')}
  const onAvatar=e=>{const f=e.target.files?.[0];if(!f)return;const r=new FileReader();r.onload=()=>{const p={...profile,avatar:r.result};setProfile(p);save('sr-profile',p);if(user)setUser({...user,avatar:r.result});toast('Avatar updated ✓')};r.readAsDataURL(f)}
  const activeRole=normalizeRole(user?.role||role)
  return <section className="wrap section"><h1>Account</h1><div className="grid2">
  {user?<Card className="account-card"><Avatar src={user.avatar||profile.avatar} name={user.name} size={84}/>
    <h2>{user.name}</h2>
    <p className="row-gap slim-row"><Badge tone={activeRole==='driver'?'accent':'ok'}>{ROLES[activeRole].icon} {roleLabel(activeRole)} account</Badge>
    <span className="muted">{user.email} · {user.provider==='supabase'?'Supabase account':'Demo account'}</span></p>
    <RolePicker value={activeRole} onChange={switchRole} legend="Account type — switch anytime"/>
    <Link to={ROLES[activeRole].home}><Button className="big">{ROLES[activeRole].cta}</Button></Link>
    {activeRole==='driver'&&<p className="muted small">Driver onboarding: complete KYC in the <Link to="/driver#driver-kyc">driver dashboard</Link> before going online.</p>}
    <Label>Profile photo</Label><input type="file" accept="image/*" onChange={onAvatar} aria-label="Upload avatar"/>
    <Label>Display name</Label><Input value={profile.name} placeholder={user.name} onChange={e=>setProfile({...profile,name:e.target.value})}/>
    <Label>Phone</Label><Input value={profile.phone} placeholder="+234…" onChange={e=>setProfile({...profile,phone:e.target.value})}/>
    <div className="row-gap"><Button onClick={()=>{save('sr-profile',{...profile,role:activeRole});if(profile.name)setUser({...user,name:profile.name,role:activeRole});toast('Profile saved ✓')}}>Save profile</Button>
    <InstallButton/>
    <Button variant="danger" onClick={async()=>{const supabase=await getSupabase();if(supabase)await supabase.auth.signOut();setUser(null);toast('Signed out')}}><LogOut size={16}/> Sign out</Button></div></Card>
  :<Card className="account-card"><h2>{mode==='signin'?'Welcome back':'Create your account'}</h2>
    <p className="muted">First, tell us who you are — {supabaseReady?'real accounts via Supabase.':'demo mode, add Supabase env vars for real accounts.'}</p>
    <RolePicker value={role} onChange={chooseRole}/>
    <Button variant="ghost" className="big google" onClick={google}><b>G</b> Continue with Google as {roleLabel(role)}</Button>
    <div className="divider">or with email</div>
    <Label>Name</Label><Input value={name} onChange={e=>setName(e.target.value)} placeholder="Your name"/>
    <Label>Email</Label><Input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/>
    <Label>Password</Label><Input type="password" value={pass} onChange={e=>setPass(e.target.value)} placeholder="At least 6 characters"/>
    <Button className="big" onClick={emailAuth}>{mode==='signin'?'Sign in as '+roleLabel(role):'Create '+roleLabel(role)+' account'}</Button>
    <button className="link-btn" onClick={()=>setMode(mode==='signin'?'signup':'signin')}>{mode==='signin'?'New here? Create account':'Already have an account? Sign in'}</button>
    <Button variant="ghost" onClick={demoIn}>Continue as demo {roleLabel(role).toLowerCase()}</Button></Card>}
  <div className="stack">
    <Card><h3>Quick links</h3>{[[ROLES[activeRole].home,ROLES[activeRole].cta],['/history','Trip history'],['/wallet','Wallet & promos'],['/saved','Saved places'],['/safety','Safety centre'],['/support','Support']].map(([to,l])=>
    <Link key={to+l} to={to} className="mini-row link-row"><span>{l}</span><ChevronRight size={16}/></Link>)}</Card>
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
export function SharedTrip(){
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
  <div id="driver-kyc"><Card><h3>🪪 Driver KYC onboarding <Badge tone={kyc.status==='verified'?'ok':'warn'}>{kyc.status}</Badge></h3>
    <p className="muted">VerifyMe/QoreID or Smile ID when configured; demo pending review otherwise. ID numbers are sent to the provider only, never stored here.</p>
    <Label>Full legal name</Label><Input value={form.fullName} onChange={e=>setForm({...form,fullName:e.target.value})} placeholder="As on your ID"/>
    <Label>Phone</Label><Input value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})} placeholder="+234…"/>
    <Label>ID type</Label><select className="input" value={form.idType} onChange={e=>setForm({...form,idType:e.target.value})} aria-label="ID type">
      <option value="nin">NIN</option><option value="drivers_license">Driver's licence (FRSC)</option><option value="bvn">BVN</option></select>
    <Label>ID number</Label><Input value={form.idNumber} onChange={e=>setForm({...form,idNumber:e.target.value})} placeholder="ID number"/>
    <label className="muted small"><input type="checkbox" checked={form.consent} onChange={e=>setForm({...form,consent:e.target.checked})}/> I consent to identity verification</label>
    <Button onClick={submitKyc} disabled={busy}>{busy?'Verifying…':'Verify identity'}</Button>
    {kyc.reference&&<p className="muted small">{kyc.provider} · {kyc.reference} · {kyc.at}</p>}</Card></div>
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
</Card>
  </div>
}

