import React,{useState} from 'react';
import {MAX_QR_WINDOWS,qrDisplayFormRule,updateQrDisplaySchedule,qrCategoryBaseOrder,cleanQrDisplaySchedule} from './qrDisplaySchedule.mjs';
import './QRDisplayScheduleEditor.css';
import RmsDateTimeWheel from './RmsDateTimeWheel.jsx';

const weekdays=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
const scopes={categories:'Категории',new:'Все новинки',new_items:'Отдельная новинка',special:'Все спецпредложения',offer_items:'Отдельное спецпредложение'};
const populated=(value)=>({priority:value?.priority??'',outside_position:value?.outside_position??'',windows:(value?.windows||[]).map(w=>({...w,days:[...w.days]}))});
const freshWindow=()=>({days:[],start:'',end:''});
const currentRule=(schedule,scope,id)=>['new','special'].includes(scope)?schedule[scope]:schedule[scope]?.[id];
function IntervalFields({value,onChange,busy,actions}){
  function changeWindow(index,patch){
    onChange({...value,windows:value.windows.map((w,j)=>j===index?{...w,...patch}:w)});
  }
  return <>
    {value.windows.map((w,index)=><fieldset key={index} disabled={busy}>
      <legend>Интервал {index+1}</legend>
      <div className="qr-schedule-times">
        <label>С<RmsDateTimeWheel kind="time" label={'Начало '+(index+1)} value={w.start} disabled={busy} onChange={start=>changeWindow(index,{start})}/></label>
        <label>До<RmsDateTimeWheel kind="time" label={'Окончание '+(index+1)} value={w.end} disabled={busy} onChange={end=>changeWindow(index,{end})}/></label>
        <button type="button" className="small" onClick={()=>onChange({...value,windows:value.windows.filter((_,i)=>i!==index)})}>Удалить интервал</button>
      </div>
      <div className="qr-schedule-days" role="group" aria-label={'Дни недели, интервал '+(index+1)}>{weekdays.map((day,i)=><label key={day}><input type="checkbox" checked={w.days.includes(i)} onChange={e=>changeWindow(index,{days:e.target.checked?[...w.days,i]:w.days.filter(d=>d!==i)})}/>{day}</label>)}</div>
    </fieldset>)}
    <div className="qr-schedule-times">
      <button type="button" className="small" disabled={busy||value.windows.length>=MAX_QR_WINDOWS} onClick={()=>onChange({...value,windows:[...value.windows,freshWindow()]})}>+ Интервал</button>
      {actions}
    </div>
  </>;
}
function CategorySchedule({categories,schedule,onSave,busy,focusCategory}){
  const [edits,setEdits]=useState({});
  const [order,setOrder]=useState(null);
  const [open,setOpen]=useState(focusCategory);
  const [error,setError]=useState('');
  const [saved,setSaved]=useState(false);
  const labels=new Map(categories);
  const ids=qrCategoryBaseOrder([...labels.keys()],order??schedule.category_order);
  const dirty=Boolean(order||Object.keys(edits).length);
  const change=(id,value)=>{setEdits({...edits,[id]:value});setError('');setSaved(false);};
  function move(index,delta){
    const next=[...ids],target=index+delta;
    if(target<0||target>=ids.length)return;
    [next[index],next[target]]=[next[target],next[index]];
    setOrder(next);setSaved(false);
  }
  async function save(event){
    event.preventDefault();
    let next=schedule;
    for(const id of ids){
      if(!Object.hasOwn(edits,id))continue;
      const result=qrDisplayFormRule({...edits[id],priority:''},true);
      if(result.error){setOpen(id);setError(labels.get(id)+': '+result.error);return;}
      next=updateQrDisplaySchedule(next,'categories',id,result.rule);
    }
    if(order)next=cleanQrDisplaySchedule({...next,category_order:order});
    if(await onSave(next)){setError('');setEdits({});setOrder(null);setSaved(true);}
  }
  return <form aria-label="Расписание показа" onSubmit={save} noValidate>
    <p>Время Баку. Стрелки задают порядок показа. В свои часы категории поднимаются выше остальных. Вне расписания категория занимает указанный номер или уходит вниз, если номер не задан. Блюда не скрываются.</p>
    <ol className="qr-schedule-list">
      {ids.map((id,index)=>{
        const name=labels.get(id),value=Object.hasOwn(edits,id)?edits[id]:populated(currentRule(schedule,'categories',id));
        const summary=value.windows.length?value.windows.map(w=>[w.days.slice().sort().map(d=>weekdays[d]).join(', '),[w.start||'…',w.end||'…'].join('–')].filter(Boolean).join(' · ')).join('; '):'Без расписания';
        return <li key={id} aria-label={name} className="qr-schedule-category">
          <div className="qr-schedule-row">
            <span className="qr-schedule-index" aria-label={'Позиция '+(index+1)}>{index+1}</span>
            <div className="qr-schedule-move">
              <button type="button" className="small" aria-label={'Поднять: '+name} disabled={busy||index===0} onClick={()=>move(index,-1)}>↑</button>
              <button type="button" className="small" aria-label={'Опустить: '+name} disabled={busy||index===ids.length-1} onClick={()=>move(index,1)}>↓</button>
            </div>
            <button type="button" className="small qr-schedule-toggle" aria-expanded={open===id} disabled={busy} onClick={()=>setOpen(open===id?'':id)}>
              <strong>{name}</strong><span>{summary}</span>
            </button>
            <label className="qr-schedule-outside">Вне расписания<input type="number" min="1" max="500" step="1" aria-label={'Позиция вне расписания: '+name} placeholder="Внизу" value={value.outside_position} disabled={busy||!value.windows.length} onChange={e=>change(id,{...value,outside_position:e.target.value})}/></label>
          </div>
          {open===id&&<div className="qr-schedule-detail">
            <IntervalFields value={value} busy={busy} onChange={next=>change(id,next)} actions={<>
              <button type="submit" className="small primary" disabled={busy||!dirty} title="Сохранить все изменения расписания в черновик">Сохранить в черновик</button>
              {saved&&<span role="status">Сохранено в черновик</span>}
            </>}/>
            {error&&<p role="alert">{error}</p>}
          </div>}
        </li>;
      })}
    </ol>
    {!ids.length&&<p>В этом меню пока нет категорий.</p>}
    {error&&!ids.includes(open)&&<p role="alert">{error}</p>}
    <div className="qr-schedule-times">
      <button type="submit" className="small primary" disabled={busy||!dirty}>Сохранить в черновик</button>
      {dirty&&<button type="button" className="small" disabled={busy} onClick={()=>{setEdits({});setOrder(null);setError('');}}>Отмена</button>}
    </div>
    <p>«Все» не считается категорией при нумерации. Если два раздела претендуют на один номер, первым будет раздел выше в списке. Интервал с окончанием раньше начала продолжается после полуночи.</p>
  </form>;
}
function ItemSchedule({scope,list,schedule,onSave,busy}){
  const [chosen,setChosen]=useState('');
  const [draft,setDraft]=useState(null);
  const [error,setError]=useState('');
  const id=list?(list.some(([k])=>k===chosen)?chosen:list[0]?.[0]||''):'';
  const value=draft??populated(currentRule(schedule,scope,id));
  const change=next=>{setDraft(next);setError('');};
  async function save(event){
    event.preventDefault();
    if(list&&!id)return;
    const result=qrDisplayFormRule(value);
    if(result.error){setError(result.error);return;}
    if(await onSave(updateQrDisplaySchedule(schedule,scope,id,result.rule)))setDraft(null);
  }
  return <form aria-label="Расписание показа" onSubmit={save} noValidate>
    <p>Время Баку. Позиции показываются только в заданные интервалы. Без интервалов ограничений нет. Меньший номер приоритета ставит позицию выше.</p>
    <div className="qr-schedule-fields">
      {list&&<label>{scopes[scope]}<select value={id} disabled={busy||!list.length} onChange={e=>{setChosen(e.target.value);change(null);}}>{!list.length&&<option value="">Нет позиций</option>}{list.map(([key,label])=><option key={key} value={key}>{label}{currentRule(schedule,scope,key)?.windows.length?' • по расписанию':''}</option>)}</select></label>}
      <label>Приоритет<input type="number" min="0" max="999" step="1" placeholder="Обычный порядок" disabled={busy||(list&&!id)} value={value.priority} onChange={e=>change({...value,priority:e.target.value})}/></label>
    </div>
    <IntervalFields value={value} busy={busy||(list&&!id)} onChange={change}/>
    {error&&<p role="alert">{error}</p>}
    <div className="qr-schedule-times">
      <button type="submit" className="small primary" disabled={busy||!draft||(list&&!id)}>Сохранить в черновик</button>
      {draft&&<button type="button" className="small" disabled={busy} onClick={()=>change(null)}>Отмена</button>}
    </div>
  </form>;
}
export default function QRDisplayScheduleEditor({categories,newItems,offers,schedule,onSave,busy,focusCategory=''}){
  const [scope,setScope]=useState('categories');
  return <section className="qb-form qr-display-schedule" aria-label="Настройки расписания">
    <h4>Расписание показа</h4>
    <label>Что настраиваем<select value={scope} disabled={busy} onChange={e=>setScope(e.target.value)}>{Object.entries(scopes).map(([k,label])=><option key={k} value={k}>{label}</option>)}</select></label>
    <div hidden={scope!=='categories'}><CategorySchedule {...{categories,schedule,onSave,busy,focusCategory}}/></div>
    {scope!=='categories'&&<ItemSchedule key={scope} {...{scope,schedule,onSave,busy}} list={{new_items:newItems,offer_items:offers}[scope]}/>}
  </section>;
}
