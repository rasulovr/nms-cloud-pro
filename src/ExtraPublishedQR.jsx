import React,{useEffect,useMemo,useRef,useState} from 'react';
import {List,X} from 'lucide-react';
import QROpeningOffer from './QROpeningOffer';
import {supabase} from './supabase';
import {cleanQrBuilder,qrBuilderOverlay,qrBuilderApplyOrder,qrBuilderText,qrBuilderLocalize,qrWinterFeatured,qrBuilderOffer} from './qrMenuBuilder.mjs';
import {qrBakuSlot,qrOrderCategories,qrProductDisplay,qrOfferDisplay} from './qrDisplaySchedule.mjs';
import {ApprovedPhotoViewer,ApprovedMenuSettings,menuDesignText,useApprovedMenuPrefs} from './ApprovedQRMenuDesign';
import {ProgressiveMenuPhoto} from './ProgressiveMenuPhoto';
import {qrMenuTitle} from './qrMenuTitle.mjs';
import {qrGuestIcons} from './qrGuestIcons.mjs';

const labels={
  ru:{loading:'Загрузка меню…',empty:'Меню пока не опубликовано или недоступно.',failed:'Меню временно недоступно.',menu:'Меню',cart:'Корзина',info:'Инфо',categories:'Категории',all:'Все',close:'Закрыть',zoom:'Фото',add:'Добавить',emptyCart:'Корзина пока пуста',total:'Итого',details:'О меню',draft:'Предпросмотр · черновик'},
  az:{loading:'Menyu yüklənir…',empty:'Menyu dərc edilməyib və ya əlçatan deyil.',failed:'Menyu müvəqqəti əlçatan deyil.',menu:'Menyu',cart:'Səbət',info:'Məlumat',categories:'Kateqoriyalar',all:'Hamısı',close:'Bağla',zoom:'Şəkil',add:'Əlavə et',emptyCart:'Səbət boşdur',total:'Cəmi',details:'Menyu haqqında',draft:'Önizləmə · qaralama'},
  en:{loading:'Loading the menu…',empty:'This menu is not published or is unavailable.',failed:'The menu is temporarily unavailable.',menu:'Menu',cart:'Cart',info:'Info',categories:'Categories',all:'All',close:'Close',zoom:'Photo',add:'Add',emptyCart:'Your cart is empty',total:'Total',details:'About the menu',draft:'Preview · draft'}
};
const money=value=>value.toFixed(2)+' ₼';
const langs=['az','ru','en'];

export default function ExtraPublishedQR({id,draft=null,initialLanguage='ru'}){
  const [state,setState]=useState({loading:true});
  const [language,setLanguage]=useState(langs.includes(initialLanguage)?initialLanguage:'ru');
  const [slot,setSlot]=useState(qrBakuSlot);
  const [closed,setClosed]=useState(false);
  const [screen,setScreen]=useState('menu');
  const [group,setGroup]=useState('');
  const [photo,setPhoto]=useState(null);
  const [cart,setCart]=useState({});
  const sheet=useRef(null);
  const prefs=useApprovedMenuPrefs(!draft);
  const t=labels[language],pt=menuDesignText[language];
  useEffect(()=>{
    const timer=window.setInterval(()=>setSlot(qrBakuSlot()),15000);
    return ()=>window.clearInterval(timer);
  },[]);
  useEffect(()=>{
    if(draft)return;
    let active=true;
    const request=new AbortController();
    const timer=window.setTimeout(()=>request.abort(),12000);
    async function get(){
      if(!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)){if(active)setState({});return;}
      try{
        const {data,error}=await supabase.rpc('rms_extra_qr_published',{p_branch:id}).abortSignal(request.signal).maybeSingle();
        if(active)setState(error?{failed:true}:{data});
      }catch{if(active)setState({failed:true});}
      finally{window.clearTimeout(timer);}
    }
    void get();
    return ()=>{active=false;window.clearTimeout(timer);request.abort();};
  },[id,Boolean(draft)]);
  const menu=draft||state.data;
  const model=useMemo(()=>{
    if(!menu)return null;
    const doc=cleanQrBuilder(menu.document);
    const all=qrBuilderOverlay([],doc,id,{allowNew:true}).map(p=>qrBuilderLocalize(p,p,language));
    const products=qrBuilderApplyOrder(all,doc).filter(p=>qrProductDisplay(doc.display_schedule,p,p.menuBuilderTags?.includes('new')===true,slot).visible);
    const categories=qrOrderCategories([...new Set(products.map(p=>p.category))],doc.display_schedule,slot);
    return {name:menu.branch_name,products,categories,doc,
      header:qrWinterFeatured(products,doc.winter_featured,language,[],{allowAnyBranch:true}),
      offer:qrOfferDisplay(doc.display_schedule,doc.offer?.product_id,slot).visible?qrBuilderOffer(products,doc,[],language):null};
  },[menu,language,slot,id]);
  const duration=model?.offer?.duration;
  useEffect(()=>{
    if(draft||!duration||closed)return;
    const timer=window.setTimeout(()=>setClosed(true),duration);
    return ()=>window.clearTimeout(timer);
  },[Boolean(draft),duration,closed]);
  const change=(p,dir)=>setCart(last=>({...last,[p.id]:Math.min(99,Math.max(0,(last[p.id]||0)+dir))}));
  const move=id=>{setScreen(id);if(!draft)window.scrollTo({top:0,behavior:'instant'});};
  const qty=p=>cart[p.id]||0;
  const lines=model?.products.filter(p=>qty(p))??[];
  const count=lines.reduce((n,p)=>n+qty(p),0);
  const total=lines.reduce((n,p)=>n+qty(p)*p.baseCents,0)/100;
  const showGroup=model?.categories.includes(group)?group:'';
  const choose=value=>{setGroup(value);if(sheet.current?.open)sheet.current.close();};
  const categoryName=id=>!id?t.all:qrBuilderText(model.doc.categories[id]?.names,language)||id;
  const step=p=><div className="stepper"><button type="button" className="qty-minus" aria-label={pt.minus+': '+p.name} onClick={()=>change(p,-1)}/><b>{qty(p)}</b><button type="button" className="qty-plus" aria-label={pt.plus+': '+p.name} onClick={()=>change(p,1)}/></div>;
  const navigation=<nav aria-label="QR Menu" className="main-nav bc1-browse-nav bc4-preview-nav">
    {[['menu',t.menu],['cart',t.cart+(count?' · '+count:'')],['info',t.info],['settings',pt.title]].map(([id,label])=>{
      const Icon=qrGuestIcons[id];return <button type="button" key={id} className={screen===id?'active':''} aria-current={screen===id?'page':undefined} onClick={()=>move(id)}><Icon size={20} aria-hidden="true"/>{label}</button>;
    })}
  </nav>;
  return <main data-approved-qr-design="true" data-bc1-browse={screen} data-qr-extra-preview={draft?'true':undefined}
    className={`app-shell qr-extra-shell menu-view-${prefs.view} menu-background-${prefs.color==='original'?'travertine':prefs.color}`}>
    <header className="hero qr-premium-hero qr-header-graphite-glass qr-extra-hero">
      {model?.header?.image&&<div className="qr-extra-hero-image"><ProgressiveMenuPhoto mode="hero" src={model.header.image} alt=""/></div>}
      <div className="hero-topline"><span className="brand-mark">QR MENU</span>
        <div className="language-switch" role="group" aria-label="Language selection">{langs.map(l=><button type="button" key={l} className={language===l?'active':''} aria-pressed={language===l} onClick={()=>setLanguage(l)}>{l.toUpperCase()}</button>)}</div>
      </div>
      <div className="hero-reference-copy"><h1 className="hero-reference-title">{model?.name||t.menu}</h1>{draft&&<small>{t.draft}</small>}</div>
    </header>
    {!model?<section className="narrow content"><p role="status">{state.loading?t.loading:state.failed?t.failed:t.empty}</p></section>:<>
      {screen==='menu'&&<section className="content bc1-catalog">
        <div className="menu-toolbar">
          <button type="button" className="qr-category-open" aria-label={t.categories} title={t.categories} aria-haspopup="dialog" aria-controls="qr-extra-category" onClick={()=>sheet.current?.showModal()}><List size={22} aria-hidden="true"/></button>
          <dialog ref={sheet} id="qr-extra-category" className="qr-category-sheet" aria-label={t.categories} onClick={e=>{if(e.target===e.currentTarget)e.currentTarget.close();}}>
            <div className="qr-category-sheet-inner"><header><h2>{t.categories}</h2><button type="button" aria-label={t.close} onClick={()=>sheet.current.close()}><X size={20} aria-hidden="true"/></button></header>
              <div className="qr-category-choices">{['',...model.categories].map(id=><button type="button" key={id} aria-pressed={showGroup===id} onClick={()=>choose(id)}>{categoryName(id)}</button>)}</div>
            </div>
          </dialog>
          <div className="categories">{model.categories.map(id=><button type="button" key={id} className={showGroup===id?'active':''} aria-pressed={showGroup===id} onClick={()=>choose(id===showGroup?'':id)}>{categoryName(id)}</button>)}</div>
        </div>
        <div className="product-grid">{model.products.filter(p=>!showGroup||p.category===showGroup).map(p=><article className="product-card" key={p.id}>
          <button type="button" className="food-photo" disabled={!p.image} aria-label={t.zoom+': '+p.name} onClick={e=>setPhoto({source:p.image,label:p.name,fit:'contain',trigger:e.currentTarget})}>
            {p.image?<><ProgressiveMenuPhoto backdrop src={p.image} alt={p.name} loading="lazy"/><span className="zoom-hint">{t.zoom}</span></>:<span className="photo-placeholder">QR</span>}
          </button>
          <div className="product-body"><div className="product-title"><h3>{qrMenuTitle(p.name,language)}</h3></div>
            {p.description&&<p className="qr-card-description">{p.description}</p>}
            <div className="product-footer"><strong>{money(p.price)}</strong>{qty(p)?step(p):<button className="add" type="button" aria-label={t.add+': '+p.name} onClick={()=>change(p,1)}><b>{t.add}</b><span aria-hidden="true">+</span></button>}</div>
          </div>
        </article>)}</div>
      </section>}
      {screen==='cart'&&<section className="narrow content"><h2>{t.cart}</h2>{!lines.length?<p>{t.emptyCart}</p>:<>
        <div className="line-list">{lines.map(p=><article className="qr-extra-cart-line" key={p.id}><div><b>{p.name}</b><small>{money(p.price)}</small></div>{step(p)}</article>)}</div>
        <div className="total-card"><span>{t.total}</span><b>{money(total)}</b></div>
      </>}</section>}
      {screen==='info'&&<section className="narrow content"><h2>{t.details}</h2><p>{model.name}</p></section>}
      {screen==='settings'&&<ApprovedMenuSettings prefs={prefs} text={pt} onBack={()=>move('menu')}/>}
      {navigation}
      {photo&&<ApprovedPhotoViewer photo={photo} language={language} onDismiss={()=>setPhoto(null)}/>}
      {!draft&&model.offer&&!closed&&<QROpeningOffer offer={model.offer} language={language} onClose={()=>setClosed(true)}/>}
    </>}
    <footer><span>Powered by</span><b>RMS PRO</b><small>QR Menu</small></footer>
  </main>;
}
