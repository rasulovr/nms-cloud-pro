import React,{useId,useState} from 'react';
import {MAX_QR_WINDOWS,qrDisplayFormRule,updateQrDisplaySchedule} from './qrDisplaySchedule.mjs';
import './QRDisplayScheduleEditor.css';

const weekdays=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
const scopes={categories:'Категория',new:'Все новинки',new_items:'Отдельная новинка',special:'Все спецпредложения',offer_items:'Отдельное спецпредложение'};
const blank=()=>({priority:'',windows:[]});
const populated=(value)=>({priority:value?.priority??'',windows:(value?.windows||[]).map(w=>({...w,days:[...w.days]}))});
const freshWindow=()=>({days:[],start:'',end:''});
const currentRule=(schedule,scope,id)=>['new','special'].includes(scope)?schedule[scope]:schedule[scope]?.[id];
export default function QRDisplayScheduleEditor({categories,newItems,offers,schedule,onSave,busy,focusCategory=''}){
  const options={categories,new_items:newItems,offer_items:offers};
  const [scope,setScope]=useState('categories');
  const [chosen,setChosen]=useState(focusCategory);
  const [draft,setDraft]=useState(null);
  const [error,setError]=useState('');
  const baseId=useId();
  const list=options[scope];
  const id=list?(list.some(([k])=>k===chosen)?chosen:list[0]?.[0]||''):'';
  const stored=currentRule(schedule,scope,id);
  const isCategory=scope==='categories';
  const value=draft||populated(stored)||blank();
  const pick=(next,key='')=>{setScope(next);setChosen(key);setDraft(null);setError('');};
  const change=(next)=>{setDraft(next);setError('');};
  const changeWindow=(index,patch)=>change({...value,windows:value.windows.map((w,j)=>j===index?{...w,...patch}:w)});
  async function save(event){
    event.preventDefault();
    if (list&&!id) return;
    const result=qrDisplayFormRule(isCategory?{...value,priority:''}:value);
    if(result.error){setError(result.error);return;}
    if(await onSave(updateQrDisplaySchedule(schedule,scope,id,result.rule))) setDraft(null);
  }
  return <form className="qb-form qr-display-schedule" aria-label="Расписание показа" onSubmit={save} noValidate>
    <h4>Расписание показа</h4>
    {isCategory
      ? <p>Время Баку. В интервале категория поднимается в начало меню. Вне интервала она опускается ниже категорий без расписания, но её блюда остаются доступны. Без интервалов действует обычный порядок.</p>
      : <p>Время Баку. В начале интервала позиции появляются, в указанное время окончания скрываются. Пустое расписание сохраняет обычный показ. Меньший приоритет ставит выше (0 — самый высокий); без номера действует обычный порядок.</p>}
    <div className="qr-schedule-fields">
      <label>Что настраиваем<select value={scope} disabled={busy} onChange={e=>pick(e.target.value)}>{Object.entries(scopes).map(([k,label])=><option key={k} value={k}>{label}</option>)}</select></label>
      {list&&<label>{scopes[scope]}<select value={id} disabled={busy||!list.length} onChange={e=>pick(scope,e.target.value)}>{!list.length&&<option value="">Нет позиций</option>}{list.map(([key,label])=><option key={key} value={key}>{label}{currentRule(schedule,scope,key)?.windows.length?(isCategory?' • поднимается по расписанию':' • по расписанию'):''}</option>)}</select></label>}
      {!isCategory&&<label>Приоритет<input type="number" min="0" max="999" step="1" placeholder="Обычный порядок" disabled={busy||(list&&!id)} value={value.priority} onChange={e=>change({...value,priority:e.target.value})}/></label>}
    </div>
    {value.windows.map((w,index)=><fieldset key={index} disabled={busy}>
      <legend>Интервал {index+1}</legend>
      <div className="qr-schedule-times">
        <label>С<input type="time" aria-label={'Начало '+(index+1)} value={w.start} onInput={e=>changeWindow(index,{start:e.target.value})}/></label>
        <label>До<input type="time" aria-label={'Окончание '+(index+1)} value={w.end} onInput={e=>changeWindow(index,{end:e.target.value})}/></label>
        <button type="button" className="small" onClick={()=>change({...value,windows:value.windows.filter((_,i)=>i!==index)})}>Удалить интервал</button>
      </div>
      <div className="qr-schedule-days" role="group" aria-label={'Дни недели, интервал '+(index+1)}>{weekdays.map((day,i)=><label key={day} htmlFor={baseId+'-'+index+'-'+i}><input id={baseId+'-'+index+'-'+i} type="checkbox" checked={w.days.includes(i)} onChange={e=>changeWindow(index,{days:e.target.checked?[...w.days,i]:w.days.filter(d=>d!==i)})}/>{day}</label>)}</div>
    </fieldset>)}
    {value.windows.length>0&&<p>Если «До» раньше «С», интервал продолжается после полуночи. Дни отмечают начало интервала.</p>}
    {error&&<p role="alert">{error}</p>}
    <div className="qr-schedule-times">
      <button type="button" className="small" disabled={busy||(list&&!id)||value.windows.length>=MAX_QR_WINDOWS} onClick={()=>change({...value,windows:[...value.windows,freshWindow()]})}>+ Интервал</button>
      <button type="submit" className="small primary" disabled={busy||!draft||(list&&!id)}>Сохранить в черновик</button>
      {isCategory&&value.windows.length>0&&<button type="button" className="small" disabled={busy} onClick={()=>change({priority:'',windows:[]})}>Сбросить расписание</button>}
      {draft&&<button type="button" className="small" disabled={busy} onClick={()=>{setDraft(null);setError('');}}>Отмена</button>}
    </div>
  </form>;
}
