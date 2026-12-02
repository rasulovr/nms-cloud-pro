import React,{useState} from 'react';
import {qrExtraInfo,qrExtraInfoLimits,qrInfoUrl} from './qrExtraInfo.mjs';

const fields={working_hours:'Часы работы',address:'Адрес',phone:'Телефон',wifi_name:'Имя гостевой сети Wi‑Fi',wifi_password:'Пароль гостевой сети Wi‑Fi',instagram:'Instagram',facebook:'Facebook',tiktok:'TikTok',website:'Сайт'};
const placeholder={working_hours:'Пн–Пт 09:00–22:00, Сб–Вс 10:00–23:00',instagram:'@имя или ссылка',facebook:'Имя страницы или ссылка',tiktok:'@имя или ссылка',website:'https://example.com'};
export function QRExtraInfoEditor({value,busy,onSave}){
  const [edit,setEdit]=useState(()=>qrExtraInfo(value)),[show,setShow]=useState(false),[error,setError]=useState('');
  const change=(key,value)=>{setEdit(old=>({...old,[key]:value}));setError('');};
  async function save(event){
    event.preventDefault();
    const next=qrExtraInfo(edit);
    if(next.wifi_password&&!next.wifi_name){setError('Укажи название гостевой сети.');return;}
    for(const key of ['instagram','facebook','tiktok','website']){
      if(!next[key])continue;
      const url=qrInfoUrl(key,next[key]);
      if(!url){setError('Проверь ссылку: '+fields[key]+'.');return;}
      next[key]=url;
    }
    if(await onSave(next))setEdit(next);
  }
  return <form className="qb-form" onSubmit={save}>
    <h4>Info · Информация о заведении</h4>
    <p>Данные появятся в разделе Info гостевого меню после публикации. Указывай только гостевую сеть Wi‑Fi: её пароль будет виден гостям.</p>
    <label>О заведении<textarea rows={3} value={edit.about} maxLength={qrExtraInfoLimits.about} onChange={e=>change('about',e.target.value)}/></label>
    <div className="qb-row">{Object.entries(fields).map(([key,label])=><label key={key}>{label}
      <input type={key==='wifi_password'?(show?'text':'password'):key==='phone'?'tel':'text'} maxLength={qrExtraInfoLimits[key]}
        autoComplete={key==='wifi_password'?'new-password':undefined} placeholder={placeholder[key]} value={edit[key]} onChange={e=>change(key,e.target.value)}/>
    </label>)}</div>
    <label><input type="checkbox" checked={show} onChange={e=>setShow(e.target.checked)}/> Показать пароль в редакторе</label>
    {error&&<p role="alert">{error}</p>}
    <button type="submit" className="small primary" disabled={busy}>Сохранить в черновик</button>
  </form>;
}

export function QRExtraRatingsEditor({enabled,busy,onSave}){
  const [checked,setChecked]=useState(enabled);
  return <form className="qb-form" onSubmit={e=>{e.preventDefault();void onSave(checked);}}>
    <h4>Рейтинг блюд</h4>
    <p>Гость сможет поставить от 1 до 5 звёзд в карточке блюда. С одного браузера можно оценить блюдо только один раз. Первую оценку нельзя изменить. Когда рейтинг выключен, прежние оценки сохраняются, но гости их не видят.</p>
    <label><input type="checkbox" checked={checked} onChange={e=>setChecked(e.target.checked)}/> Показывать рейтинг блюд</label>
    <button type="submit" className="small primary" disabled={busy||enabled===checked}>Сохранить в черновик</button>
  </form>;
}
