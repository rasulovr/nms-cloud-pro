import React,{useEffect,useMemo,useState} from 'react'
import QROpeningOffer from './QROpeningOffer'
import {supabase} from './supabase'
import {cleanQrBuilder,qrBuilderOverlay,qrBuilderApplyOrder,qrBuilderText,qrBuilderLocalize,qrWinterFeatured,qrBuilderOffer} from './qrMenuBuilder.mjs'
import {qrOrderCategories,qrProductDisplay,qrOfferDisplay} from './qrDisplaySchedule.mjs'
const labels={
  ru:{loading:'Загрузка меню…',empty:'Меню пока не опубликовано.',failed:'Меню временно недоступно.'},
  az:{loading:'Menyu yüklənir…',empty:'Bu filialın menyusu hələ dərc edilməyib.',failed:'Menyu müvəqqəti əlçatan deyil.'},
  en:{loading:'Loading the menu…',empty:'This menu has not been published yet.',failed:'The menu is temporarily unavailable.'}
}
function currentSlot() {
  const values=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Baku',weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts().map(x=>[x.type,x.value]))
  return { day:['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].indexOf(values.weekday), minute:Number(values.hour)*60+Number(values.minute) }
}
export default function ExtraPublishedQR({id}) {
  const [state,setState]=useState({ loading:true })
  const [lang,setLang]=useState('ru')
  const [closed,setClosed]=useState(false)
  const [slot,setSlot]=useState(currentSlot)
  useEffect(()=>{
    const timer=window.setInterval(()=>setSlot(currentSlot()),15000)
    return ()=>window.clearInterval(timer)
  },[])
  useEffect(()=>{
    let active=true
    const get=async()=> {
      if(!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)){if(active)setState({});return}
      try{
        const {data,error}=await supabase.rpc('rms_extra_qr_published',{p_branch:id}).maybeSingle()
        if(active) setState(error ? {failed:true} : {data})
      }catch{if(active) setState({failed:true})}
    }
    void get()
    return ()=>{active=false}
  },[id])
  const model=useMemo(()=>{
    if(!state.data) return null
    const doc=cleanQrBuilder(state.data.document), branch=id
    const all=qrBuilderOverlay([],doc,branch,{allowNew:true}).map(p=>qrBuilderLocalize(p,p,lang))
    const products=qrBuilderApplyOrder(all,doc).filter(p=>qrProductDisplay(doc.display_schedule,p,p.menuBuilderNew||p.menuBuilderTags?.includes('new')===true,slot).visible)
    const categories=qrOrderCategories([...new Set(products.map(p=>p.category))],doc.display_schedule,slot)
    return { branch:state.data.branch_name,products,categories,doc,header:qrWinterFeatured(products,doc.winter_featured,lang,[],{allowAnyBranch:true}),offer:qrOfferDisplay(doc.display_schedule,doc.offer?.product_id,slot).visible?qrBuilderOffer(products,doc,[],lang):null }
  },[state,lang,slot,id])
  const duration=model?.offer?.duration
  useEffect(()=>{
    if (!duration || closed) return
    const timer=window.setTimeout(()=>setClosed(true),duration)
    return ()=>window.clearTimeout(timer)
  },[duration,closed])
  return <main style={{maxWidth:850,margin:'0 auto',padding:'24px 16px'}}>
    <div style={{display:'flex',gap:8,justifyContent:'flex-end'}}>
      {['az','ru','en'].map(l=><button type="button" key={l} aria-pressed={lang===l} onClick={()=>setLang(l)}>{l.toUpperCase()}</button>)}
    </div>
    {!model?<p role="status">{state.loading?labels[lang].loading:state.failed?labels[lang].failed:labels[lang].empty}</p>:<>
      <h1>{model.branch}</h1>
      {model.header?.image&&<figure><img src={model.header.image} alt="" style={{width:'100%',maxHeight:310,objectFit:'cover'}}/><figcaption>{model.header.full||[model.header.first,model.header.second].filter(Boolean).join(' ')}</figcaption></figure>}
      {model.offer&&!closed&&<QROpeningOffer offer={model.offer} language={lang} onClose={()=>setClosed(true)}/>}
      {model.categories.map(category=><section key={category}><h2>{qrBuilderText(model.doc.categories[category]?.names,lang)||category}</h2>
        {model.products.filter(p=>p.category===category).map(p=><article className="card" key={p.id}>
          {p.image&&<img src={p.image} alt={p.name} loading="lazy" decoding="async" style={{width:168,maxWidth:'100%',height:115,objectFit:'cover'}}/>}
          <h3>{p.name}</h3><p>{p.description}</p><strong>{p.price.toFixed(2)} ₼</strong>
        </article>)}</section>)}
    </>}
  </main>
}
