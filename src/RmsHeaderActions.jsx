import React, {useEffect,useId,useRef,useState} from 'react'
import './rms-header-actions.css'
import {backupHealth} from './rmsSystemNotifications.mjs'
import {loginNoticeStorageKey,readBrowserLoginFailures} from './rmsLoginNoticeHistory.mjs'

const copy = {
  ru:{events:'Уведомления',help:'Помощь',profile:'Профиль',session:'Операции в этой сессии',empty:'В этой сессии пока нет уведомлений.',clear:'Очистить список',close:'Закрыть',settings:'Настройки',logout:'Выйти',user:'Пользователь',role:'Роль',admin:'Администратор',links:'Быстрый переход',success:'Готово',warning:'Внимание',error:'Ошибка',info:'Статус',helpText:'Выбери нужный раздел ниже. В «Выручке» можно выбрать дату и филиал. В «Отчётах» — период и тип отчёта.'},
  az:{events:'Bildirişlər',help:'Kömək',profile:'Profil',session:'Bu sessiyadakı əməliyyatlar',empty:'Bu sessiyada hələ bildiriş yoxdur.',clear:'Siyahını təmizlə',close:'Bağla',settings:'Ayarlar',logout:'Çıxış',user:'İstifadəçi',role:'Rol',admin:'Administrator',links:'Sürətli keçid',success:'Hazır',warning:'Diqqət',error:'Xəta',info:'Status',helpText:'Aşağıdan bölməni seçin. Gəlirdə tarix və filialı, hesabatlarda isə dövrü və hesabat növünü seçə bilərsiniz.'}
}
const systemCopy = {
  ru:{title:'Состояние RMS Pro',critical:'Критично',recommendation:'Рекомендация',backup:'Резервная копия',backupUnknown:'Пока нет подтверждённой полной резервной копии.',backupHealthy:'Последняя подтверждённая копия:',backupOld:'Полная резервная копия не подтверждалась более',backupDays:'дней.',backupTip:'Проверьте, что полная копия сохранена в отдельном защищённом месте и восстанавливается. Скачивание JSON не подтверждает полный бэкап. Раздел: Настройки → Бэкап и очистка данных.',backupAction:'Открыть настройки',login:'Неудачные входы RMS',attempts:'Неудачных попыток в текущих счётчиках за 24 часа:',locks:'Активных блокировок:',loginTip:'Если вы не узнаёте эти попытки, проверьте журнал входов и доступы пользователей.',access:'Изменения пользователей и прав',changes:'Записей об изменениях за 7 дней:',release:'Версия приложения',updated:'Приложение обновлено',loading:'Проверяю состояние системы…',unavailable:'Не удалось проверить состояние системы. Это не означает, что проблем нет.',retry:'Повторить проверку'},
  az:{title:'RMS Pro sistem vəziyyəti',critical:'Kritik',recommendation:'Tövsiyə',backup:'Ehtiyat nüsxə',backupUnknown:'Təsdiqlənmiş tam ehtiyat nüsxə hələ qeydə alınmayıb.',backupHealthy:'Son təsdiqlənmiş nüsxə:',backupOld:'Tam ehtiyat nüsxə bu müddətdən çoxdur təsdiqlənməyib:',backupDays:'gün.',backupTip:'Tam nüsxənin ayrıca qorunan yerdə saxlanıldığını və bərpa edildiyini yoxlayın. JSON faylının endirilməsi tam nüsxəni təsdiqləmir. Bölmə: Ayarlar → Ehtiyat nüsxə.',backupAction:'Ayarları aç',login:'Uğursuz RMS girişləri',attempts:'24 saat üzrə cari sayğaclarda uğursuz cəhdlər:',locks:'Aktiv bloklamalar:',loginTip:'Cəhdləri tanımırsınızsa, giriş jurnalını və istifadəçi icazələrini yoxlayın.',access:'İstifadəçi və icazə dəyişiklikləri',changes:'7 gün üzrə qeydə alınan dəyişikliklər:',release:'Tətbiq versiyası',updated:'Tətbiq yeniləndi',loading:'Sistem vəziyyəti yoxlanılır…',unavailable:'Sistem vəziyyəti yoxlanmadı. Bu, problemin olmadığını göstərmir.',retry:'Yenidən yoxla'}
};
const release = typeof __RMS_DEPLOYED_VERSION__ === 'string' ? __RMS_DEPLOYED_VERSION__ : '';
const formatTime=(value,lang)=>{
  const time=Date.parse(value);
  return Number.isFinite(time)?new Intl.DateTimeFormat(lang==='az'?'az-AZ':'ru-RU',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Baku'}).format(time):null;
};
const noticeCopy = {
  ru:{loginWarning:'Неудачные входы',loginCritical:'Есть блокировки входа',unavailable:'Статус системы недоступен'},
  az:{loginWarning:'Uğursuz girişlər',loginCritical:'Giriş bloklanıb',unavailable:'Sistem vəziyyəti əlçatan deyil'}
}

export function RmsBackupOverview({load,lang}) {
  const ru=lang!=='az', u=systemCopy[ru?'ru':'az'];
  const [record,setRecord]=useState(null);
  const [reload,setReload]=useState(0);
  useEffect(()=>{
    let current=true;
    Promise.resolve().then(load).then(({data,error})=>{
      if(error||!data?.checked_at)throw new Error('Status unavailable');
      if(current)setRecord(data);
    }).catch(()=>{if(current)setRecord(false)});
    return ()=>{current=false};
  },[load,reload]);
  const health=record?backupHealth(record.last_backup_at,record.monitoring_since,Date.parse(record.checked_at)):null;
  return <div className="card span-2">
    <div className="card-head"><h3>{ru?'Автоматический бэкап':'Avtomatik ehtiyat nüsxə'}</h3>
      <button type="button" className="small" disabled={record===null} onClick={()=>{setRecord(null);setReload(n=>n+1)}}>{ru?'Обновить статус':'Vəziyyəti yenilə'}</button>
    </div>
    <p className="hint" role="status">{record===false?u.unavailable:record===null?u.loading:
      health?.known?u.backupHealthy+' '+formatTime(health.date,lang):u.backupUnknown}</p>
    <p className="hint">{ru?'Полная копия включает базу данных и файлы из хранилища. Ручной экспорт JSON в этот статус не засчитывается.':'Tam nüsxəyə verilənlər bazası və saxlancdakı fayllar daxildir. Əl ilə JSON ixracı bu statusa daxil deyil.'}</p>
  </div>;
}
function Notice({label,summary,severity='info',defaultOpen=false,unread=false,onRead,children}) {
  const [expanded,setExpanded]=useState(defaultOpen);
  return <li data-severity={severity} data-security-unread={unread||undefined}>
    <details className="rms-ha-notice" open={expanded} onToggle={event=>{
      const open=event.currentTarget.open;
      setExpanded(open);
      if(open)onRead?.();
    }}>
      <summary><b title={label}>{label}</b>{summary&&<span>{summary}</span>}<Chevron/></summary>
      <div className="rms-ha-notice-body">{children}</div>
    </details>
  </li>;
}
function backupNoticeLabel(health,locale) {
  if(health.days===null)return locale==='ru'?'Дата последней резервной копии неизвестна.':'Son ehtiyat nüsxənin tarixi məlum deyil.';
  if(locale==='az')return health.known
    ? (health.days===0?'Ehtiyat nüsxə son 24 saatda yaradılıb.':`Ehtiyat nüsxə ${health.days} gündür yaradılmayıb.`)
    : `${health.days} günlük müşahidədə tam ehtiyat nüsxə təsdiqlənməyib.`;
  const plural=new Intl.PluralRules('ru').select(health.days);
  const duration=`${health.days} ${{one:'день',few:'дня',many:'дней'}[plural]||'дней'}`;
  return health.known
    ? (health.days===0?'Резервная копия создана за последние сутки.':`Резервная копия не создавалась ${duration}.`)
    : (health.days===0?'Полная резервная копия ещё не подтверждена.':`За ${duration} наблюдения полная резервная копия не подтверждена.`);
}
function securityStatus(data,browserFailures) {
  const serverJournal=data?.security_server_history===true;
  const fallback=!serverJournal&&browserFailures;
  const failed=serverJournal?Number(data?.internal_attempts)||0:Math.max(Number(data?.internal_attempts)||0,Number(fallback?.count)||0);
  const locked=Number(data?.internal_locks)||0, burst=serverJournal&&Number(data?.security_failures_15m)>=5;
  const lastFailure=data?.last_failed_at;
  const lastLock=data?.security_events?.find(event=>event.kind==='login_lock')?.at;
  const marker=failed||locked?JSON.stringify([lastFailure||(fallback?.last??failed),lastLock||(locked||null)]):'';
  return {serverJournal,failed,locked,burst,fallback,marker,threat:!!(locked||burst)};
}
function SystemNotices({state,lang,onRetry,onBackup,releaseChanged,security:status=securityStatus(state.data,null),securityUnread,onReadSecurity}) {
  const locale=lang==='az'?'az':'ru', u=systemCopy[locale], short=noticeCopy[locale], data=state.data;
  const health=data?backupHealth(data.last_backup_at,data.monitoring_since,Date.parse(data.checked_at)):null;
  const {serverJournal,failed,locked,burst,fallback,threat}=status;
  const securityTitle=locale==='ru'?'Безопасность':'Təhlükəsizlik';
  const backup=health&&<Notice key="backup" label={backupNoticeLabel(health,locale)} severity={health.severity}>
    <p>{health.known
      ? u.backupHealthy+' '+formatTime(health.date,lang)
      : u.backupUnknown+(data.monitoring_since
        ? ' '+(locale==='ru'?'Начало наблюдения:':'Müşahidənin başlanğıcı:')+' '+formatTime(data.monitoring_since,lang)+'.'
        : '')}</p>
    {health.severity!=='success'&&<p>{u.backupTip}</p>}
    {onBackup&&<button type="button" className="rms-ha-link" onClick={onBackup}>{u.backupAction}</button>}
  </Notice>;
  const auditArea=locale==='ru'
    ? {daily_revenue:'Выручка',daily_revenue_entries:'Выручка',daily_expenses:'Расходы',salary_periods:'Зарплата',salary_payments:'Выплаты',supplier_purchases:'Закупки',supplier_payments:'Оплаты поставщикам',suppliers:'Поставщики',employees:'Сотрудники',branches:'Филиалы',menu_items:'Позиции меню'}
    : {daily_revenue:'Gəlir',daily_revenue_entries:'Gəlir',daily_expenses:'Xərclər',salary_periods:'Maaş',salary_payments:'Ödənişlər',supplier_purchases:'Alışlar',supplier_payments:'Təchizatçı ödənişləri',suppliers:'Təchizatçılar',employees:'İşçilər',branches:'Filiallar',menu_items:'Menyu'};
  const auditVerb=locale==='ru'?{create:'Создание',update:'Изменение',delete:'Удаление'}:{create:'Yaradıldı',update:'Dəyişdirildi',delete:'Silindi'};
  const security=data||fallback?<Notice key="security" label={securityTitle}
    summary={locked?short.loginCritical:burst?(locale==='ru'?'Серия неудачных входов':'Ardıcıl uğursuz girişlər'):failed?`${short.loginWarning}: ${failed}`:null}
    unread={securityUnread} onRead={onReadSecurity}>
          {data&&<p>{serverJournal?(locale==='ru'?'Неудачные входы за 24 часа:':'24 saatda uğursuz girişlər:'):u.attempts} {failed}. {u.locks} {locked}.</p>}
          {fallback&&<p>{locale==='ru'?'В этом браузере за последние 24 часа:':'Bu brauzerdə son 24 saatda:'} {fallback.count}{fallback.capped?'+':''}. {formatTime(fallback.last,lang)}</p>}
          {burst&&<p>{locale==='ru'?'Несколько ошибок за короткое время. Это повод проверить доступы, но не доказательство атаки.':'Qısa müddətdə bir neçə uğursuz cəhd. Girişləri yoxlayın.'}</p>}
          {!!(failed||locked)&&<p>{u.loginTip} {formatTime(data?.last_failed_at,lang)}</p>}
          {!!data?.access_changes&&<p>{u.changes} {data.access_changes}. {formatTime(data.last_access_change_at,lang)}</p>}
          {serverJournal&&<details className="rms-ha-security-journal"><summary>{locale==='ru'?'Журнал безопасности':'Təhlükəsizlik jurnalı'}</summary>
            {!!data.security_events?.length
              ? <ol>{data.security_events.map((event,i)=><li key={i}>
                <time dateTime={event.at}>{formatTime(event.at,lang)}</time>{' · '}
                {(locale==='ru'?{login_success:'Вход выполнен',login_failure:'Неверные данные входа',login_lock:'Вход заблокирован',login_reset:'Сброс блокировки',access_change:'Изменены пользователи или права'}:{login_success:'Uğurlu giriş',login_failure:'Uğursuz giriş',login_lock:'Giriş bloklandı',login_reset:'Bloklama ləğv edildi',access_change:'Giriş icazələri dəyişdi'})[event.kind]}
                {event.actor&&' · '+event.actor}
              </li>)}</ol>
              : <p>{locale==='ru'?'Нет записанных событий.':'Qeydə alınmış hadisə yoxdur.'}</p>}
          </details>}
          {serverJournal&&<details><summary>{locale==='ru'?'Журнал изменений':'Dəyişikliklər jurnalı'}</summary>
            {!!data.business_changes?.length
              ? <ol>{data.business_changes.map((event,i)=><li key={i}>
                <time dateTime={event.at}>{formatTime(event.at,lang)}</time>{' · '}
                {auditVerb[event.action]|| (locale==='ru'?'Действие':'Əməliyyat')}{': '}{auditArea[event.area]}
                {event.actor&&' · '+event.actor}
              </li>)}</ol>
              : <p>{locale==='ru'?'Нет записанных изменений.':'Qeydə alınmış dəyişiklik yoxdur.'}</p>}
          </details>}
  </Notice>:null;
  return <section className="rms-ha-system" aria-label={u.title}>
    <ul className="rms-ha-system-list">
      {threat&&security}
      {!data&&state.error&&<Notice label={short.unavailable} severity="warning">
        <p>{u.unavailable}</p><button type="button" className="rms-ha-link" onClick={onRetry}>{u.retry}</button>
      </Notice>}
      {backup}
      {!threat&&security}
      {release&&<Notice defaultOpen label={releaseChanged?u.updated:u.release}><p>{u.release}: <b>{release}</b></p></Notice>}
    </ul>
    {!data&&!state.error&&<p role="status">{u.loading}</p>}
  </section>;
}
const Chevron = () => <svg viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="m3 4.5 3 3 3-3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>

export default function RmsHeaderActions({bell,help,lang,name,initial,isAdmin,links=[],onSelect,onLogout,toastEvent,loadSystemStatus,onBackup,accountId,loginIdentifier}) {
  const ui=copy[lang==='az'?'az':'ru'];
  const [active,setActive]=useState(null),[items,setItems]=useState([]),[readThrough,setReadThrough]=useState(0);
  const box=useRef(null),panel=useRef(null),buttons=useRef({}),sequence=useRef(0),id=useId();
  const [system,setSystem]=useState({data:null,error:false});
  const [recheck,setRecheck]=useState(0);
  const [browserFailures,setBrowserFailures]=useState(null);
  useEffect(()=>{
    if(!isAdmin||!loginIdentifier){setBrowserFailures(null);return;}
    let alive=true,latest=0;
    const refresh=async()=>{
      const run=++latest;
      const result=await readBrowserLoginFailures(loginIdentifier);
      if(alive&&latest===run)setBrowserFailures(result);
    };
    const onStorage=event=>{if(event.key===loginNoticeStorageKey||event.key===null)refresh();};
    refresh();
    const timer=setInterval(refresh,60000);
    window.addEventListener('storage',onStorage);
    return ()=>{alive=false;clearInterval(timer);window.removeEventListener('storage',onStorage);};
  },[isAdmin,loginIdentifier,active]);
  useEffect(()=>{
    if(!loadSystemStatus)return;
    let alive=true,busy=false;
    const refresh=async()=>{
      if(!alive||busy||document.visibilityState==='hidden')return;
      busy=true;
      try {
        const {data,error}=await loadSystemStatus();
        if(error||!data?.checked_at)throw new Error('Status unavailable');
        if(alive)setSystem({data,error:false});
      } catch {
        if(alive)setSystem({data:null,error:true});
      } finally {busy=false}
    };
    refresh();
    const timer=setInterval(refresh,180000);
    document.addEventListener('visibilitychange',refresh);
    return ()=>{alive=false;clearInterval(timer);document.removeEventListener('visibilitychange',refresh)};
  },[loadSystemStatus,recheck]);
  const health=system.data&&backupHealth(system.data.last_backup_at,system.data.monitoring_since,Date.parse(system.data.checked_at));
  const releaseKey=accountId?'rms-release-seen:'+accountId:'';
  const [versionUnread,setVersionUnread]=useState(false);
  const [versionShown,setVersionShown]=useState(false);
  useEffect(()=>{
    if(!releaseKey||!release)return;
    try {
      const seen=localStorage.getItem(releaseKey);
      if(!seen)localStorage.setItem(releaseKey,release);
      else if(seen!==release){setVersionUnread(true);setVersionShown(true)}
    } catch {}
  },[releaseKey]);
  const security=securityStatus(system.data,browserFailures);
  const securityKey=accountId?'rms-security-seen-v1:'+accountId:'';
  const [securitySeen,setSecuritySeen]=useState(()=>{
    try{return securityKey?localStorage.getItem(securityKey)||'':''}catch{return ''}
  });
  const securityUnread=!!(security.marker&&security.marker!==securitySeen);
  const markSecurityRead=()=>{
    if(!security.marker)return;
    setSecuritySeen(security.marker);
    if(securityKey){try{localStorage.setItem(securityKey,security.marker)}catch{}}
  };
  const activeSignals=Number(health?.severity==='warning'||health?.severity==='critical')+Number(securityUnread)+Number(versionUnread&&!!loadSystemStatus);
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
  const toggle=key=>{
    if(key==='events'){
      markRead();
      if(active!=='events'&&loadSystemStatus)setRecheck(n=>n+1);
      if(versionUnread&&releaseKey){try{localStorage.setItem(releaseKey,release)}catch{}setVersionUnread(false);}
    }
    setActive(active===key?null:key)
  };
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
        {key==='events'&&active!=='events'&&(activeSignals+unread)>0&&<span className="rms-ha-unread" data-critical={health?.severity==='critical'||securityUnread} aria-hidden="true">{Math.min(activeSignals+unread,20)}</span>}
      </button>
    )}
    {active&&<section id={id+'-panel'} aria-labelledby={id+'-'+active} tabIndex={-1} ref={panel} className="rms-ha-panel">
      <div className="rms-ha-head"><strong>{ui[active]}</strong><button type="button" onClick={close} aria-label={ui.close}>×</button></div>
      {active==='events'&&<>{loadSystemStatus&&<SystemNotices state={system} lang={lang} releaseChanged={versionShown} security={security} securityUnread={securityUnread} onReadSecurity={markSecurityRead} onRetry={()=>setRecheck(n=>n+1)} onBackup={onBackup?()=>{close();onBackup()}:null}/>}{items.length?<><p>{ui.session}</p><ol className="rms-ha-system-list rms-ha-history">{items.map(item=><Notice key={item.id} label={item.message} severity={item.type==='error'?'critical':item.type}><p><strong>{ui[item.type]}:</strong> {item.message}</p></Notice>)}</ol>
        <button type="button" className="rms-ha-link" onClick={()=>{setItems([]);markRead();panel.current?.focus();}}>{ui.clear}</button></>:!loadSystemStatus&&<p>{ui.empty}</p>}</>}
      {active==='help'&&<><p>{ui.helpText}</p>{links.length>0&&<nav aria-label={ui.links}>{links.map(link=><button className="rms-ha-link" key={link.id} type="button" onClick={()=>go(link.id)}>{link.label}</button>)}</nav>}</>}
      {active==='profile'&&<><p>{name||displayName} · {ui.role}: {isAdmin?ui.admin:ui.user}</p>
        {links.some(link=>link.id==='settings')&&<button type="button" className="rms-ha-link" onClick={()=>go('settings')}>{ui.settings}</button>}
        <button type="button" className="rms-ha-link rms-ha-exit" onClick={()=>{close();onLogout();}}>{ui.logout}</button></>}
    </section>}
  </div>;
}
