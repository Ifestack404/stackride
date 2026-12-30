import React,{useEffect,useMemo,useRef,useState} from 'react'
import {Link} from 'react-router-dom'
import {Camera,Trash2,Download,ShieldCheck,Car,Home,Briefcase,HeartPulse,Wallet,Lock,Star,LogOut} from 'lucide-react'
import {Button,Badge,Card,Input,Label,Switch,Avatar,Dialog} from './ui.jsx'
import {getSupabase,supabaseReady,fetchProfile,syncProfile,uploadAvatar,removeAvatarFile} from './supabase.js'
import {useApp,load,save,ROLES,normalizeRole,roleLabel} from './shared.jsx'
import {money} from './data.js'

export const PROFILE_DEFAULTS={
  name:'',bio:'',phone:'',avatar:'',role:'rider',home:'',work:'',
  emergencyName:'',emergencyPhone:'',language:'en',currency:'NGN',units:'km',
  notifications:{trips:true,receipts:true,safety:true,promos:false},
  paymentMethod:'wallet',
  driver:{make:'',model:'',colour:'',plate:'',licence:''},
}
export const mergeProfile=(p={})=>({...PROFILE_DEFAULTS,...p,
  notifications:{...PROFILE_DEFAULTS.notifications,...(p.notifications||{})},
  driver:{...PROFILE_DEFAULTS.driver,...(p.driver||{})}})

// Centre-crop any image to a 512px square JPEG (preview + upload + local).
function cropAvatar(file){
  return new Promise((resolve,reject)=>{
    const url=URL.createObjectURL(file);const img=new Image()
    img.onload=()=>{try{
      const size=Math.min(img.naturalWidth,img.naturalHeight)
      const c=document.createElement('canvas');c.width=c.height=512
      c.getContext('2d').drawImage(img,(img.naturalWidth-size)/2,(img.naturalHeight-size)/2,size,size,0,0,512,512)
      URL.revokeObjectURL(url)
      c.toBlob(b=>b?resolve({blob:b,dataUrl:c.toDataURL('image/jpeg',0.85)}):reject(new Error('crop failed')),'image/jpeg',0.85)
    }catch(e){reject(e)}}
    img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('Could not read that image'))}
    img.src=url
  })
}

export function ProfileManager({profile,setProfile,activeRole,onSignOut}){
  const{user,setUser,toast,trips,saved,setSaved,wallet,points,payments,city}=useApp()
  const p=mergeProfile(profile)
  const[busy,setBusy]=useState(false)
  const[synced,setSynced]=useState('')
  const[newPass,setNewPass]=useState('');const[confirmPass,setConfirmPass]=useState('')
  const[deleteOpen,setDeleteOpen]=useState(false);const[deleteText,setDeleteText]=useState('')
  const fileRef=useRef(null)
  const phoneVerified=Boolean(load('sr-phone-verified',false)&&p.phone&&load('sr-phone','')===p.phone)
  const kyc=load('sr-kyc',{status:'not started'})
  const set=(k,v)=>setProfile(mergeProfile({...p,[k]:v}))
  const setDriver=(k,v)=>set('driver',{...p.driver,[k]:v})
  const setNotif=(k,v)=>set('notifications',{...p.notifications,[k]:v})

  const stats=useMemo(()=>{
    const done=trips.filter(t=>t.status==='completed')
    const rated=done.filter(t=>t.rating>0)
    const rating=activeRole==='driver'?'4.92':(rated.length?(rated.reduce((a,t)=>a+t.rating,0)/rated.length).toFixed(2):'—')
    return{trips:done.length,total:trips.length,rating,points}
  },[trips,points,activeRole])

  // Pull cloud profile once on mount (Supabase accounts); local wins if empty.
  useEffect(()=>{let live=true;(async()=>{
    if(!supabaseReady||user?.provider!=='supabase')return
    const supabase=await getSupabase();if(!supabase)return
    const{data}=await supabase.auth.getSession();const uid=data.session?.user?.id;if(!uid)return
    const row=await fetchProfile(supabase,uid);if(!live||!row)return
    const cloud=mergeProfile({
      name:row.display_name||'',bio:row.bio||'',phone:row.phone||'',avatar:row.avatar_url||'',
      home:row.home_address||'',work:row.work_address||'',
      emergencyName:row.emergency_contact?.name||'',emergencyPhone:row.emergency_contact?.phone||'',
      language:row.preferences?.language,currency:row.preferences?.currency,units:row.preferences?.units,
      notifications:row.preferences?.notifications,paymentMethod:row.preferences?.paymentMethod,
      driver:row.driver_profile||{},role:normalizeRole(row.role||activeRole),
    })
    // Only fill fields the local copy has not set, so unsaved edits survive.
    const merged=mergeProfile({...cloud,...Object.fromEntries(Object.entries(p).filter(([,v])=>v!==''&&v!=null&&!(typeof v==='object'&&!Object.values(v).some(Boolean))))})
    setProfile(merged);save('sr-profile',merged);setSynced('Profile loaded from Supabase ☁️')
  })();return()=>{live=false}},[]) // eslint-disable-line

  const persist=async(next,msg='Profile saved ✓')=>{
    const full=mergeProfile({...next,role:activeRole})
    setProfile(full);save('sr-profile',full)
    if(user)setUser({...user,name:full.name||user.name,avatar:full.avatar||'',phone:full.phone,role:activeRole})
    // Home/Work mirror into Saved places
    setSaved(prev=>{
      let out=prev.filter(s=>!['Home','Work'].includes(s.label))
      if(full.work)out=[{label:'Work',address:full.work},...out]
      if(full.home)out=[{label:'Home',address:full.home},...out]
      return out
    })
    let cloud=false
    if(supabaseReady&&user?.provider==='supabase'){
      const supabase=await getSupabase()
      if(supabase){const{data}=await supabase.auth.getSession()
        if(data.session?.user)cloud=await syncProfile(supabase,data.session.user,{...full,phoneVerified})}
    }
    setSynced(cloud?'Saved locally + synced to Supabase ☁️':'Saved on this device — run profile-schema.sql in Supabase for cloud sync')
    toast(msg)
  }

  const onAvatar=async e=>{
    const f=e.target.files?.[0];e.target.value='';if(!f)return
    if(!f.type.startsWith('image/'))return toast('Choose an image file')
    setBusy(true)
    try{
      const{blob,dataUrl}=await cropAvatar(f)
      let avatar=dataUrl,cloud=false
      if(supabaseReady&&user?.provider==='supabase'){
        const supabase=await getSupabase()
        if(supabase){const{data}=await supabase.auth.getSession()
          const url=await uploadAvatar(supabase,data.session?.user?.id,blob)
          if(url){avatar=url;cloud=true}}
      }
      await persist({...p,avatar},cloud?'Avatar uploaded to Supabase Storage ✓':'Avatar saved on this device ✓ (cropped square)')
    }catch(err){toast(err.message||'Avatar upload failed')}
    setBusy(false)
  }
  const removeAvatar=async()=>{
    setBusy(true)
    if(supabaseReady&&user?.provider==='supabase'){
      const supabase=await getSupabase()
      if(supabase){const{data}=await supabase.auth.getSession();await removeAvatarFile(supabase,data.session?.user?.id)}
    }
    await persist({...p,avatar:''},'Avatar removed');setBusy(false)
  }

  const changePassword=async()=>{
    if(newPass.length<6)return toast('Password must be at least 6 characters')
    if(newPass!==confirmPass)return toast('Passwords do not match')
    if(user?.provider!=='supabase')return toast('Demo account — password change activates with a real Supabase account')
    setBusy(true)
    const supabase=await getSupabase()
    const{error}=supabase?await supabase.auth.updateUser({password:newPass}):{error:{message:'Supabase not configured'}}
    setBusy(false)
    if(error)return toast(error.message)
    setNewPass('');setConfirmPass('');toast('Password changed ✓')
  }

  const exportData=()=>{
    const data={exportedAt:new Date().toISOString(),account:{name:user?.name,email:user?.email,role:activeRole,provider:user?.provider},
      profile:{...p,avatar:p.avatar?.startsWith('data:')?'(local image omitted)':p.avatar,phoneVerified},
      wallet,loyaltyPoints:points,savedPlaces:saved,trips,payments}
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
    a.download='stackride-my-data.json';a.click();URL.revokeObjectURL(a.href)
    toast('Your data exported ⬇️')
  }

  const deleteAccount=async()=>{
    if(deleteText.trim().toUpperCase()!=='DELETE')return toast('Type DELETE to confirm')
    const supabase=await getSupabase();if(supabase)await supabase.auth.signOut().catch(()=>{})
    Object.keys(localStorage).filter(k=>k.startsWith('sr-')).forEach(k=>localStorage.removeItem(k))
    sessionStorage.removeItem('sr-active-trip')
    setDeleteOpen(false);setUser(null)
    toast('Demo account deleted — local data cleared. Real auth-user deletion needs a server admin call.')
  }

  return <div className="profile-manager">
    <div className="profile-head">
      <div className="avatar-wrap">
        <Avatar src={p.avatar||user?.avatar} name={p.name||user?.name} size={104}/>
        <button type="button" className="avatar-cam" aria-label="Upload profile photo" onClick={()=>fileRef.current?.click()} disabled={busy}><Camera size={16}/></button>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={onAvatar} aria-label="Upload avatar"/>
      </div>
      <div className="profile-head-info">
        <h2>{p.name||user?.name}</h2>
        <p className="muted">{user?.email}</p>
        <p className="row-gap slim-row">
          <Badge tone={activeRole==='driver'?'accent':'ok'}>{ROLES[activeRole].icon} {roleLabel(activeRole)}</Badge>
          {phoneVerified?<Badge tone="ok"><ShieldCheck size={13}/> Phone verified</Badge>:<Badge tone="warn">Phone not verified</Badge>}
          <Badge>{user?.provider==='supabase'?'Supabase account':'Demo account'}</Badge>
        </p>
        <div className="row-gap slim-row">
          <Button variant="ghost" onClick={()=>fileRef.current?.click()} disabled={busy}>{busy?'Working…':'Change photo'}</Button>
          {(p.avatar||user?.avatar)&&<Button variant="ghost" onClick={removeAvatar} disabled={busy}><Trash2 size={15}/> Remove</Button>}
        </div>
        <p className="muted small">Photo is centre-cropped square{user?.provider==='supabase'?' and uploaded to Supabase Storage (avatars bucket)':' and saved on this device'}.</p>
      </div>
    </div>

    <div className="grid4 profile-stats">
      {[['⭐ Rating',stats.rating,activeRole==='driver'?'Driver rating (demo)':'Your trip ratings'],
        ['🚗 Trips',stats.trips,stats.total+' total incl. cancelled'],
        ['⭐ Loyalty',stats.points.toLocaleString()+' pts','500 pts = ₦500 credit'],
        ['👛 Wallet',money(wallet,city),'StackRide balance']].map(([t,v,d])=>
        <Card key={t} className="stat"><p className="muted">{t}</p><h2>{v}</h2><small>{d}</small></Card>)}
    </div>

    <Card className="profile-section"><h3>👤 Personal details</h3>
      <Label>Display name</Label><Input value={p.name} placeholder={user?.name} onChange={e=>set('name',e.target.value)}/>
      <Label>Email</Label><Input value={user?.email||''} disabled aria-label="Email (from sign-in)"/>
      <p className="muted small">Email comes from your sign-in and cannot be edited here.</p>
      <Label>Phone {phoneVerified&&<Badge tone="ok">Verified ✓</Badge>}</Label>
      <Input value={p.phone} placeholder="+234…" inputMode="tel" onChange={e=>set('phone',e.target.value)}/>
      {!phoneVerified&&<p className="muted small">Verify it with the SMS code card on this page to earn the verified badge.</p>}
      <Label>Bio</Label>
      <textarea className="input area" rows={3} maxLength={280} placeholder={activeRole==='driver'?'Tell riders about yourself — years driving, areas you know…':'A line about you…'}
        value={p.bio} onChange={e=>set('bio',e.target.value)} aria-label="Bio"/>
      <p className="muted small">{p.bio.length}/280</p>
    </Card>

    <Card className="profile-section"><h3><Home size={17}/> Addresses & saved places</h3>
      <Label>🏠 Home address</Label><Input value={p.home} placeholder="e.g. Lekki Phase 1, Lagos" onChange={e=>set('home',e.target.value)}/>
      <Label><Briefcase size={14}/> Work address</Label><Input value={p.work} placeholder="e.g. Victoria Island, Lagos" onChange={e=>set('work',e.target.value)}/>
      <p className="muted small">Saving mirrors Home/Work into <Link to="/saved">Saved places</Link> for one-tap booking.</p>
      <Label><HeartPulse size={14}/> Emergency contact name</Label>
      <Input value={p.emergencyName} placeholder="e.g. Mum" onChange={e=>set('emergencyName',e.target.value)}/>
      <Label>Emergency contact phone</Label>
      <Input value={p.emergencyPhone} placeholder="+234…" inputMode="tel" onChange={e=>set('emergencyPhone',e.target.value)}/>
    </Card>

    {activeRole==='driver'&&<Card className="profile-section"><h3><Car size={17}/> Driver profile</h3>
      <div className="grid2 profile-grid">
        <div><Label>Car make</Label><Input value={p.driver.make} placeholder="Toyota" onChange={e=>setDriver('make',e.target.value)}/></div>
        <div><Label>Model</Label><Input value={p.driver.model} placeholder="Corolla" onChange={e=>setDriver('model',e.target.value)}/></div>
        <div><Label>Colour</Label><Input value={p.driver.colour} placeholder="Silver" onChange={e=>setDriver('colour',e.target.value)}/></div>
        <div><Label>Plate number</Label><Input value={p.driver.plate} placeholder="LND-123XY" onChange={e=>setDriver('plate',e.target.value.toUpperCase())}/></div>
      </div>
      <Label>Driving licence number</Label>
      <Input value={p.driver.licence} placeholder="FRSC licence number" onChange={e=>setDriver('licence',e.target.value)}/>
      <p className="muted small">Only the last 4 digits sync to the cloud. Full number stays on this device.</p>
      <div className="mini-row"><span>🪪 KYC status</span>
        <Badge tone={kyc.status==='verified'?'ok':'warn'}>{kyc.status}</Badge></div>
      <Link to="/driver#driver-kyc"><Button variant="ghost">Complete KYC onboarding</Button></Link>
    </Card>}

    <Card className="profile-section"><h3>⚙️ Preferences</h3>
      <div className="grid2 profile-grid">
        <div><Label>Language</Label><select className="input" value={p.language} onChange={e=>set('language',e.target.value)} aria-label="Language">
          {[['en','English'],['pcm','Nigerian Pidgin'],['yo','Yorùbá'],['ha','Hausa'],['ig','Igbo'],['fr','Français'],['es','Español']].map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></div>
        <div><Label>Currency</Label><select className="input" value={p.currency} onChange={e=>set('currency',e.target.value)} aria-label="Currency">
          {['NGN','USD','GBP','EUR','GHS','KES','ZAR'].map(c=><option key={c} value={c}>{c}</option>)}</select></div>
        <div><Label>Distance units</Label><select className="input" value={p.units} onChange={e=>set('units',e.target.value)} aria-label="Distance units">
          <option value="km">Kilometres (km)</option><option value="mi">Miles (mi)</option></select></div>
        <div><Label>Default payment</Label><select className="input" value={p.paymentMethod} onChange={e=>set('paymentMethod',e.target.value)} aria-label="Default payment method">
          <option value="wallet">StackRide wallet</option><option value="paystack">Paystack (card/transfer/USSD)</option><option value="cash">Cash to driver</option></select></div>
      </div>
      <h4>Notifications</h4>
      {[['trips','Trip updates','Driver matched, arriving, completed'],['receipts','Payment receipts','Wallet top-ups and fare receipts'],
        ['safety','Safety alerts','SOS and trusted-contact alerts'],['promos','Promos & offers','Discount codes and loyalty offers']].map(([k,t,d])=>
        <div key={k} className="mini-row"><span><b>{t}</b><small>{d}</small></span>
          <Switch checked={Boolean(p.notifications[k])} onChange={v=>setNotif(k,v)} label={t}/></div>)}
    </Card>

    <Card className="profile-section"><h3><Wallet size={17}/> Payment methods</h3>
      {[['wallet','👛 StackRide wallet',money(wallet,city)+' balance'],['paystack','💳 Paystack checkout','Card · transfer · USSD · QR · mobile money'],['cash','💵 Cash','Pay driver directly']].map(([id,t,d])=>
        <div key={id} className="mini-row"><span><b>{t}</b><small>{d}</small></span>
          {p.paymentMethod===id?<Badge tone="ok">Default</Badge>
            :<Button variant="ghost" onClick={()=>persist({...p,paymentMethod:id},'Default payment updated ✓')}>Make default</Button>}</div>)}
      <Link to="/wallet"><Button variant="ghost">Manage wallet & top up</Button></Link>
    </Card>

    <div className="row-gap profile-save">
      <Button className="big" onClick={()=>persist(p)} disabled={busy}>Save profile</Button>
      {synced&&<span className="muted small">{synced}</span>}
    </div>

    <Card className="profile-section"><h3><Lock size={17}/> Security & your data</h3>
      <Label>New password</Label><Input type="password" value={newPass} placeholder="At least 6 characters" onChange={e=>setNewPass(e.target.value)} autoComplete="new-password"/>
      <Label>Confirm new password</Label><Input type="password" value={confirmPass} placeholder="Repeat password" onChange={e=>setConfirmPass(e.target.value)} autoComplete="new-password"/>
      <div className="row-gap">
        <Button variant="ghost" onClick={changePassword} disabled={busy}>Change password</Button>
        <Button variant="ghost" onClick={exportData}><Download size={15}/> Export my data (JSON)</Button>
        <Button variant="ghost" onClick={onSignOut}><LogOut size={15}/> Sign out</Button>
      </div>
      <div className="danger-zone">
        <b>Delete account</b>
        <p className="muted small">Demo deletion clears your profile, trips, wallet and settings from this device and signs you out. Deleting the real Supabase auth user needs a server admin call in production.</p>
        <Button variant="danger" onClick={()=>setDeleteOpen(true)}><Trash2 size={15}/> Delete my account</Button>
      </div>
    </Card>

    <Dialog open={deleteOpen} onClose={()=>setDeleteOpen(false)} title="Delete account?">
      <p className="muted">This clears all StackRide data on this device. Type <b>DELETE</b> to confirm.</p>
      <Input value={deleteText} placeholder="DELETE" onChange={e=>setDeleteText(e.target.value)} aria-label="Type DELETE to confirm"/>
      <div className="row-gap">
        <Button variant="danger" onClick={deleteAccount}>Delete account</Button>
        <Button variant="ghost" onClick={()=>setDeleteOpen(false)}>Cancel</Button>
      </div>
    </Dialog>
  </div>
}
