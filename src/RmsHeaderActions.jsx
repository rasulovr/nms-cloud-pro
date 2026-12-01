import React, {useEffect,useId,useRef,useState} from 'react'
import './rms-header-actions.css'

const copy = {
  ru:{events:'Уведомления',help:'Помощь',profile:'Профиль',session:'Операции в этой сессии',empty:'В этой сессии пока нет уведомлений.',clear:'Очистить список',close:'Закрыть',settings:'Настройки',logout:'Выйти',user:'Пользователь',role:'Роль',admin:'Администратор',links:'Быстрый переход',success:'Готово',warning:'Внимание',error:'Ошибка',info:'Статус',helpText:'Выбери нужный раздел ниже. В «Выручке» можно выбрать дату и филиал. В «Отчётах» — период и тип отчёта.'},
  az:{events:'Bildirişlər',help:'Kömək',profile:'Profil',session:'Bu sessiyadakı əməliyyatlar',empty:'Bu sessiyada hələ bildiriş yoxdur.',clear:'Siyahını təmizlə',close:'Bağla',settings:'Ayarlar',logout:'Çıxış',user:'İstifadəçi',role:'Rol',admin:'Administrator',links:'Sürətli keçid',success:'Hazır',warning:'Diqqət',error:'Xəta',info:'Status',helpText:'Aşağıdan bölməni seçin. Gəlirdə tarix və filialı, hesabatlarda isə dövrü və hesabat növünü seçə bilərsiniz.'}
}
const Chevron = () => <svg viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="m3 4.5 3 3 3-3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>

export default function RmsHeaderActions({bell,help,lang,name,initial,isAdmin,links=[],onSelect,onLogout,toastEvent}) {
  const ui=copy[lang==='az'?'az':'ru'];
  const [active,setActive]=useState(null),[items,setItems]=useState([]),[readThrough,setReadThrough]=useState(0);
  const box=useRef(null),panel=useRef(null),buttons=useRef({}),sequence=useRef(0),id=useId();
  const displayName=isAdmin?'Admin':name||ui.user;
  const markRead=()=>setReadThrough(sequence.current);
  const unread=items.filter(item=>item.id>readThrough).length;
  useEffect(()=>{
    if(!toastEvent)return;
    const handler=e=>{
      const message=String(e.detail?.message??'').trim().slice(0,500);
      if(!message)return;
      const type=['success','warning','error','info'].includes(e.detail?.type)?e.detail.type:'info';
      const item={id:++sequence.current,type,message};
      setItems(previous=>[item,...previous].slice(0,20));
    };
    window.addEventListener(toastEvent,handler);
    return ()=>window.removeEventListener(toastEvent,handler);
  },[toastEvent]);
  useEffect(()=>{
    if(!active)return;
    panel.current?.focus();
    const outside=e=>{if(!box.current?.contains(e.target))setActive(null)};
    document.addEventListener('pointerdown',outside);
    return ()=>document.removeEventListener('pointerdown',outside);
  },[active]);
  const close=()=>{setActive(null);buttons.current[active]?.focus();};
  const toggle=key=>{if(key==='events')markRead();setActive(active===key?null:key)};
  const go=key=>{close();onSelect(key)};
  return <div ref={box} className="rms-pro-topbar-actions rms-header-actions" onKeyDown={e=>{if(e.key==='Escape'&&active){e.preventDefault();close();}}}>
    {[
      ['events',ui.events,bell],
      ['help',ui.help,help],
      ['profile',displayName,<span className="rms-ha-avatar" aria-hidden="true">{initial}</span>]
    ].map(([key,label,icon])=>
      <button key={key} id={id+'-'+key} ref={element=>{buttons.current[key]=element;}} type="button" className="rms-ha-trigger"
        title={label} aria-label={key==='profile'?ui.profile+': '+label:label} aria-controls={active===key?id+'-panel':undefined} aria-expanded={active===key} onClick={()=>toggle(key)}>
        <span className="rms-ha-icon" aria-hidden="true">{icon}</span><span className="rms-ha-label">{label}{key==='profile'&&<Chevron/>}</span>
        {key==='events'&&unread>0&&active!=='events'&&<span className="rms-ha-unread" aria-hidden="true">{Math.min(unread,20)}</span>}
      </button>
    )}
    {active&&<section id={id+'-panel'} aria-labelledby={id+'-'+active} tabIndex={-1} ref={panel} className="rms-ha-panel">
      <div className="rms-ha-head"><strong>{ui[active]}</strong><button type="button" onClick={close} aria-label={ui.close}>×</button></div>
      {active==='events'&&<><p>{ui.session}</p>{items.length?<><ol className="rms-ha-history">{items.map(item=><li key={item.id}><b data-type={item.type}>{ui[item.type]}</b><span>{item.message}</span></li>)}</ol>
        <button type="button" className="rms-ha-link" onClick={()=>{setItems([]);markRead();panel.current?.focus();}}>{ui.clear}</button></>:<p>{ui.empty}</p>}</>}
      {active==='help'&&<><p>{ui.helpText}</p>{links.length>0&&<nav aria-label={ui.links}>{links.map(link=><button className="rms-ha-link" key={link.id} type="button" onClick={()=>go(link.id)}>{link.label}</button>)}</nav>}</>}
      {active==='profile'&&<><p>{name||displayName} · {ui.role}: {isAdmin?ui.admin:ui.user}</p>
        {links.some(link=>link.id==='settings')&&<button type="button" className="rms-ha-link" onClick={()=>go('settings')}>{ui.settings}</button>}
        <button type="button" className="rms-ha-link rms-ha-exit" onClick={()=>{close();onLogout();}}>{ui.logout}</button></>}
    </section>}
  </div>;
}
