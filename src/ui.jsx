import React from 'react'
export const cn=(...a)=>a.filter(Boolean).join(' ')
export function Button({variant='primary',className='',...p}){return <button className={cn('btn','btn-'+variant,className)} {...p}/>}
export function Badge({children,tone=''} ){return <span className={'badge '+tone}>{children}</span>}
export function Card({className='',children}){return <div className={'card '+className}>{children}</div>}
export function Input(p){return <input className="input" {...p}/>}
export function Label({children}){return <label className="label">{children}</label>}
export function Switch({checked,onChange,label}){return <button type="button" role="switch" aria-checked={checked} className={'switch '+(checked?'on':'')} onClick={()=>onChange(!checked)}><span/>{label&&<em>{label}</em>}</button>}
export function Tabs({tabs,value,onChange}){return <div className="tabs" role="tablist">{tabs.map(t=><button key={t.id} role="tab" aria-selected={value===t.id} className={value===t.id?'active':''} onClick={()=>onChange(t.id)}>{t.label}</button>)}</div>}
export function Progress({value}){return <div className="progress"><i style={{width:Math.min(100,Math.max(0,value))+'%'}}/></div>}
export function Skeleton({h=80}){return <div className="skeleton" style={{height:h}}/>}
export function Avatar({src,name,size=44}){return src?<img className="avatar" style={{width:size,height:size}} src={src} alt={name||'avatar'} loading="lazy" decoding="async" width={size} height={size}/>:<span className="avatar fallback" style={{width:size,height:size}}>{(name||'?').slice(0,1)}</span>}
export function Accordion({items}){const[open,setOpen]=React.useState(0);return <div className="accordion">{items.map(([q,a],i)=><div key={i} className="acc-item"><button onClick={()=>setOpen(open===i?-1:i)} aria-expanded={open===i}>{q}<span>{open===i?'−':'+'}</span></button>{open===i&&<p>{a}</p>}</div>)}</div>}
export function Dialog({open,onClose,title,children}){if(!open)return null;return <div className="overlay" onClick={onClose}><div className="dialog" role="dialog" aria-modal="true" onClick={e=>e.stopPropagation()}><div className="dialog-head"><h3>{title}</h3><button aria-label="Close" onClick={onClose}>✕</button></div>{children}</div></div>}
export function Toasts({items}){return <div className="toasts">{items.map(t=><div key={t.id} className="toast">{t.msg}</div>)}</div>}
export function Stars({value,onRate}){return <div className="stars">{[1,2,3,4,5].map(n=><button key={n} type="button" aria-label={n+' stars'} className={n<=value?'on':''} onClick={()=>onRate&&onRate(n)}>★</button>)}</div>}
