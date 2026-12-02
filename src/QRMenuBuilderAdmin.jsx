import {navigationKey,readNavigation,writeNavigation} from './rmsNavigationMemory.mjs';
import {qrFeedbackBranches} from './qrExtraInfo.mjs';
import {QRExtraInfoEditor,QRExtraRatingsEditor} from './QRExtraSettings';
import RmsLoading from './RmsLoading.jsx';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {supabase} from './supabase';
import {ArrowDown,ArrowUp,GripVertical,ScanLine,Store,ExternalLink,ListChecks,Layers,CalendarClock,Megaphone,Image,CloudUpload,Search,ChevronRight,Utensils,Plus,Info,Star} from 'lucide-react';
import {localizeCategory,localizeProduct} from './qrMenuTranslations';
import {branchMenuConfigTable,normalizeProduct,prepareNativeQrRows} from './qrMenuNative';
import QRPaperTag from './QRPaperTag';
import {tagLabels,tagCodes,tagsForProduct,isNewProduct} from './qrMenuTags.mjs';
import {emptyQrBuilder,cleanQrBuilder,qrBuilderBranches,qrBuilderLanguages,qrBuilderText,qrBuilderImage,qrBuilderApplyOrder,qrBuilderMoveRow,qrBuilderTransferOrder,qrBuilderOverlay,cleanWinterFeatured,qrWinterFeatured,winterSloganForm,winterSloganLimit} from './qrMenuBuilder.mjs';
import './QRMenuBuilderAdmin.css';
import QRPositionPhoto from './QRPositionPhoto';
import QRMenuCodePrint, { QR_CODE_LABEL } from './QRMenuCodePrint';
import QROpeningOfferPreview from './QROpeningOfferPreview';
import QRDisplayScheduleEditor from './QRDisplayScheduleEditor';
import {cleanQrDisplaySchedule,qrCategoryBaseOrder,qrIsScheduledNovelty} from './qrDisplaySchedule.mjs';
import starterDocument from './qrStarterPreview.json';
import {qrPositionEffectiveImage,qrPositionPhotoEdit} from './qrPositionPhoto.mjs';
import {qrBuilderCanRemoveCategory,qrBuilderCategorySources,qrBuilderDeleteCategory,qrBuilderArchivedCategoryIds,qrBuilderRestoreSourceCategory} from './qrMenuCategoryDeletion.mjs';
import {productFactsKey,productFactsForm,parseProductFacts,qrProductFacts} from './qrProductFacts.mjs';

const ExtraGuestPreview=React.lazy(()=>import('./QRMenu').then(m=>({default:m.ExtraPublishedQR})));
const BranchGuestPreview=React.lazy(()=>import('./QRMenu').then(m=>({default:m.QRBranchPreview})));
const starterDraft=cleanQrBuilder(starterDocument);
export function QRStarterPreview({name,label}){
  return <section className="card span-2 qr-builder qb-studio" aria-label={label+': '+name}>
    <h3>{label}: {name}</h3>
    <React.Suspense fallback={<RmsLoading label="Загрузка предпросмотра…"/>}>
      <ExtraGuestPreview id="starter-preview" draft={{branch_name:name,document:starterDraft}}/>
    </React.Suspense>
  </section>;
}
const locales=qrBuilderLanguages;
const workspaceSections=[
  {id:'preview',label:'Предпросмотр',icon:Image},
  {id:'categories',label:'Категории',icon:Layers},
  {id:'items',label:'Позиции',icon:ListChecks},
  {id:'schedule',label:'Расписание показа',icon:CalendarClock},
  {id:'offer',label:'Спецпредложение',icon:Megaphone},
  {id:'winter',label:'Шапки',icon:Image},
  {id:'qr-code',label:'QR-код',icon:ScanLine},
  {id:'info',label:'Info',icon:Info,extra:true},
  {id:'ratings',label:'Рейтинг',icon:Star,extra:true},
];
const blank=()=>({kind:'new',category:'',image:'',price:'',tags:[],names:{},descriptions:{},facts:productFactsForm()});
const emptyOffer=()=>({enabled:false,product_id:'',image:'',seconds:5,titles:{},descriptions:{}});
const texts=o=>Object.fromEntries(locales.filter(l=>String(o?.[l]||'').trim()).map(l=>[l,o[l].trim()]));
const cents=x=>/^\d{1,5}(?:[.,]\d{1,2})?$/.test(String(x).trim())?Math.round(Number(String(x).replace(',','.'))*100):null;
const errText=e=>String(e?.message||e).includes('QR_BUILDER_STALE')?'Черновик изменился в другом окне. Обновите страницу перед сохранением.':e?.message||'Не удалось сохранить';
function originalCopy(p){
  if(p.snapshotCopy){const from=(field)=>Object.fromEntries(locales.filter(l=>p.snapshotCopy[l]?.[field]).map(l=>[l,p.snapshotCopy[l][field]]));return {names:from('name'),descriptions:from('description')};}
  return {names:{ru:p.name||''},descriptions:{ru:p.description||''}};
}
async function listQrChoices(branch){
  if(branch==='BC4')return Promise.all([import('./bc4MenuProjection.mjs'),import('./bc4InPlaceCatalogue.json')]).then(([p,j])=>p.projectBC4(j.default));
  if(branch==='BC5')return Promise.all([import('./bc5MenuProjection.mjs'),import('./bc5InPlaceCatalogue.json')]).then(([p,j])=>p.projectBC5(j.default));
  const [menu,config]=await Promise.all([
    supabase.rpc('qr_get_public_menu',{p_branch_code:branch}),
    supabase.from('rms_qr_tables').select('qr_code_url').eq('branch_id',branch).eq('table_number',branchMenuConfigTable).maybeSingle()
  ]);
  if(menu.error||config.error)throw menu.error||config.error;
  let cfg={};
  try{cfg=JSON.parse(config.data?.qr_code_url||'{}')||{};}catch{/* Older rows may have a QR URL instead of JSON. */}
  return doc=>prepareNativeQrRows(menu.data||[],cfg,doc).map(raw=>{
    const item=normalizeProduct(raw,branch);
    const snapshotCopy=Object.fromEntries(locales.map(l=>[l,localizeProduct(item,l)]));
    return {...item,name:snapshotCopy.ru.name,description:snapshotCopy.ru.description,snapshotCopy};
  });
}
function Localized({label,value,onChange,large=false,limit=160}){
  const Tag=large?'textarea':'input';
  return <div className="qb-languages"><b>{label}</b>{locales.map(lang=><label key={lang}>{lang.toUpperCase()}<Tag aria-label={label+' '+lang.toUpperCase()} maxLength={limit} value={value?.[lang]||''} onChange={e=>onChange({...value,[lang]:e.target.value})}/></label>)}</div>;
}
export default function QRMenuBuilderAdmin({initialBranch='BC5', printConfig, canEdit=true, extraMenu, selectableBranches=qrBuilderBranches, navigationScope=''}){
  const branchKey=navigationScope&&navigationKey(navigationScope,'qr-builder-branch',initialBranch);
  const [branch,setBranch]=useState(()=>!extraMenu&&selectableBranches.includes(initialBranch)?readNavigation(branchKey,selectableBranches,initialBranch):(printConfig?.selectedBranch?.code||initialBranch));
  useEffect(()=>{if(canEdit&&!extraMenu)writeNavigation(branchKey,branch,initialBranch);},[branchKey,branch,initialBranch,canEdit,extraMenu]);
  const printBranch=canEdit&&!extraMenu
    ? {id:branch,code:branch,name:printConfig?.branchName?.(branch)||branch}
    : printConfig?.selectedBranch;
  const printPanel=printBranch&&printConfig
    ? <QRMenuCodePrint key={branch} branches={[printBranch]} tables={printConfig.tables} getUrl={printConfig.getUrl} lang={printConfig.lang} privatePreview={printConfig.privatePreview}/>
    : null;
  return <section className="card span-2 qr-builder qb-studio" aria-label="Конструктор QR-меню">
    <header className="qb-studio-head">
      <div className="qb-studio-brand">
        <span className="qb-studio-mark" aria-hidden="true"><ScanLine size={27}/></span>
        <div>
          <span className="qb-eyebrow">RMS PRO · QR MENU</span>
          <h3>Конструктор QR-меню</h3>
        </div>
      </div>
      <div className="qb-studio-branch">
        <label><span><Store size={14} aria-hidden="true"/> {extraMenu?'Меню':'Филиал'}</span><select value={extraMenu?.name||branch} disabled={!canEdit||Boolean(extraMenu)} onChange={e=>setBranch(e.target.value)}>{(canEdit&&!extraMenu?selectableBranches:[extraMenu?.name||branch]).map(x=><option key={x}>{x}</option>)}</select></label>
        <a className="qb-guest-link" href={printConfig?.getUrl?.(branch)||('/qr-menu?branch='+encodeURIComponent(branch))} target="_blank" rel="noopener noreferrer">Меню для гостя <ExternalLink size={15} aria-hidden="true"/></a>
      </div>
    </header>
    {canEdit ? <BranchBuilder key={branch} navigationScope={navigationScope} branch={branch} extraMenu={extraMenu} branchName={printBranch?.name} printPanel={printPanel} printLabel={QR_CODE_LABEL[printConfig?.lang]||QR_CODE_LABEL.ru}/> :
      <div className="qb-workspace">
        <nav className="qb-studio-nav" aria-label="Конструктор">
          <button type="button" className="qb-nav-button" aria-pressed="true"><ScanLine size={17} aria-hidden="true"/><span>{QR_CODE_LABEL[printConfig?.lang]||QR_CODE_LABEL.ru}</span><ChevronRight size={13} className="qb-nav-chevron" aria-hidden="true"/></button>
        </nav>
        <div className="qb-content">{printPanel}</div>
      </div>}
  </section>;
}
function BranchBuilder({branch,extraMenu,branchName,printPanel,printLabel,navigationScope}){
  const [doc,setDoc]=useState(emptyQrBuilder),[rev,setRev]=useState(0),[liveRev,setLiveRev]=useState(0);
  const [base,setBase]=useState([]),[oldTags,setOldTags]=useState({});
  const [status,setStatus]=useState(''),[loaded,setLoaded]=useState(false),[busy,setBusy]=useState(false);
  const [loadingMenu,setLoadingMenu]=useState(true),[loadAttempt,setLoadAttempt]=useState(0);
  const hasFeedback=Boolean(extraMenu)||qrFeedbackBranches.includes(branch);
  const subKey=navigationScope&&navigationKey(navigationScope,'qr-builder',branch);
  const readSub=(key,allowed)=>readNavigation(subKey&&subKey+':'+key,allowed);
  const visibleWorkspace=workspaceSections.filter(x=>(!x.extra||hasFeedback)&&(x.id!=='winter'||extraMenu||branch==='BC5')&&(x.id!=='qr-code'||printPanel));
  const [scheduleCategory,setScheduleCategory]=useState(()=>readSub('schedule'));
  const [venueFallback,setVenueFallback]=useState(null);
  const [tab,setTab]=useState(()=>readSub('tab',visibleWorkspace.map(x=>x.id))||'preview'),[search,setSearch]=useState(''),[limit,setLimit]=useState(35);
  const [categoryId,setCategoryId]=useState(''),[catNames,setCatNames]=useState({});
  const [editId,setEditId]=useState(''),[edit,setEdit]=useState(blank);
  const editorForm=useRef(null);
  useEffect(()=>{
    if(tab!=='items'||!editId)return;
    const element=editorForm.current;
    if(!element)return;
    element.scrollIntoView({block:'start',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
    element.focus({preventScroll:true});
  },[tab,editId]);
  const [photoBusy,setPhotoBusy]=useState(false);
  const [categoryView,setCategoryView]=useState(()=>readSub('category')),[reorder,setReorder]=useState(null);
  const [categoryOrder,setCategoryOrder]=useState(null);
  const [categoryForm,setCategoryForm]=useState(false);
  const [deleteIntent,setDeleteIntent]=useState(null);
  const [dragging,setDragging]=useState(''),[over,setOver]=useState('');
  useEffect(()=>{
    let active=true;
    setLoaded(false);setLoadingMenu(true);setStatus('');
    if(extraMenu){
      const request = new AbortController();
      const timeout = setTimeout(()=>request.abort(),12000);
      supabase.rpc('rms_extra_qr_read',{p_branch:branch}).abortSignal(request.signal).maybeSingle().then(({data,error})=>{
        if(!active)return;
        if(error)throw error;
        setDoc(cleanQrBuilder(data?.document));setRev(data?.revision||0);setLiveRev(data?.live_revision||0);setLoaded(true);setStatus('');
      }).catch(e=>{if(active)setStatus(request.signal.aborted?'Загрузка заняла слишком много времени. Попробуй ещё раз.':errText(e));})
        .finally(()=>{clearTimeout(timeout);if(active)setLoadingMenu(false);});
      return()=>{active=false;clearTimeout(timeout);request.abort();};
    }
    Promise.all([listQrChoices(branch),
      supabase.from('rms_qr_builder_draft').select('revision,document').eq('branch_code',branch).maybeSingle(),
      supabase.from('rms_qr_builder_live').select('revision').eq('branch_code',branch).maybeSingle(),
      supabase.from('rms_qr_product_tags').select('product_key,tag_codes').eq('branch_code',branch)]).then(([rows,d,l,t])=>{
      if(!active)return;
      if(d.error||l.error||t.error)throw d.error||l.error||t.error;
      const draft=cleanQrBuilder(d.data?.document);
      setBase(typeof rows==='function'?rows(draft):rows);setDoc(draft);setRev(d.data?.revision||0);setLiveRev(l.data?.revision||0);
      setOldTags(Object.fromEntries((t.data||[]).map(r=>[r.product_key,r.tag_codes])));
      setLoaded(true);setStatus('');
    }).catch(e=>{if(active)setStatus(errText(e));}).finally(()=>{if(active)setLoadingMenu(false);});
    return()=>{active=false;};
  },[branch,extraMenu?.id,loadAttempt]);
  useEffect(()=>{
    if(extraMenu||!hasFeedback||!loaded||tab!=='info'||doc.venue_info)return;
    let active=true;
    supabase.from('rms_qr_info').select('working_hours,address,phone,wifi_name,wifi_password,instagram,facebook,tiktok,website').eq('branch_id',branch).maybeSingle()
      .then(({data})=>{if(active)setVenueFallback({data:data||null});},()=>{if(active)setVenueFallback({data:null});});
    return()=>{active=false;};
  },[extraMenu?.id,hasFeedback,loaded,tab,branch,Boolean(doc.venue_info)]);
  const allCats=useMemo(()=>new Map([...qrBuilderCategorySources(base,doc.items).map(p=>[p.category,qrBuilderText(p.categoryNames,'ru')||localizeCategory(p.category,'ru')||p.category]),...Object.entries(doc.categories).map(([k,x])=>[k,qrBuilderText(x.names,'ru')])]),[base,doc.categories,doc.items]);
  const archivedCategoryIds=useMemo(()=>qrBuilderArchivedCategoryIds(doc,base),[doc,base]);
  const archivedCategories=[...allCats].filter(([id])=>archivedCategoryIds.has(id));
  const cats=useMemo(()=>new Map([...allCats].filter(([id])=>!archivedCategoryIds.has(id))),[allCats,archivedCategoryIds]);
  const byId=useMemo(()=>new Map(base.map(p=>[String(p.id),p])),[base]);
  const products=useMemo(()=>{
    const ids=[...new Set([...byId.keys(),...Object.keys(doc.items)])];
    return ids.map(id=>{const actual=byId.get(id), draft=doc.items[id];return {id,actual,draft,
      name:qrBuilderText(draft?.copy?.names,'ru')||actual?.name||id,
      category:draft?.category||actual?.category||'',image:qrPositionEffectiveImage(id,branch,draft?.image||actual?.image,Boolean(draft?.image||actual?.__qr_override?.image||actual?.__qr_override?.image_url)),hidden:draft?.hidden===true};});
  },[byId,doc.items,branch]);
  const scheduleNewItems=products.filter(p=>!p.hidden&&p.category&&(Object.hasOwn(doc.display_schedule.new_items,p.id)||qrIsScheduledNovelty({...p.actual, id:p.id, category:p.category, categoryNames:{...p.actual?.categoryNames,ru:cats.get(p.category)},menuBuilderNew:p.draft?.kind==='new',menuBuilderTags:p.draft?.tags},oldTags,isNewProduct))).map(p=>[p.id,p.name]);
  const scheduleOffers=[['opening','Заставка при открытии QR'],...(branch==='BC1'?[['williams-pineapple','Williams + Ананас'],['croissant-cappuccino','Круассан + капучино']]:[])];
  const [filter,setFilter]=useState(()=>readSub('filter'));
  useEffect(()=>{
    if(!subKey)return;
    writeNavigation(subKey+':tab',tab,'preview');
    writeNavigation(subKey+':category',categoryView);
    writeNavigation(subKey+':schedule',scheduleCategory);
    writeNavigation(subKey+':filter',filter);
  },[subKey,tab,categoryView,scheduleCategory,filter]);
  const matching=qrBuilderApplyOrder(products,doc).filter(p=>(!filter||p.category===filter)&&(!search||[p.name,cats.get(p.category)].some(x=>String(x||'').toLocaleLowerCase('ru').includes(search.trim().toLocaleLowerCase('ru')))));
  const categoryIds=qrCategoryBaseOrder([...cats.keys()],categoryOrder??doc.display_schedule.category_order);
  const activeCategory=cats.has(categoryView)?categoryView:'';
  const hasUnstoredOrder=Boolean(reorder||categoryOrder);
  const visibleCategoryProducts=qrBuilderApplyOrder(products.filter(p=>p.category===activeCategory),reorder?{order:{[activeCategory]:reorder}}:doc);
  const canRemoveCategory=qrBuilderCanRemoveCategory(doc,base,activeCategory);
  const pendingDelete=activeCategory&&deleteIntent?.source===activeCategory?deleteIntent:null;
  const deleteDestinations=pendingDelete?[...cats].filter(([id])=>id!==activeCategory):[];
  function chooseCategory(id){setCategoryView(id);setReorder(null);setDragging('');setOver('');setDeleteIntent(null);setCategoryForm(false);setCategoryId('');setCatNames({});}
  function moveCategory(from,to){
    const next=qrBuilderMoveRow(categoryIds,from,to);
    if(next!==categoryIds)setCategoryOrder(next);
    setDragging('');setOver('');
  }
  async function saveCategoryOrder(){
    if(categoryOrder&&await write({...doc,display_schedule:cleanQrDisplaySchedule({...doc.display_schedule,category_order:categoryOrder})}))setCategoryOrder(null);
  }
  function showCategoryItem(p){openItem(p);setFilter(activeCategory);setSearch('');setTab('items');}
  function moveRow(from,to){
    const ids=visibleCategoryProducts.map(p=>p.id);
    const next=qrBuilderMoveRow(ids,from,to);
    if(next!==ids&&!pendingDelete)setReorder(next);
    setDragging('');setOver('');
  }
  async function saveOrder(){
    if(reorder&&await write({...doc,order:{...doc.order,[activeCategory]:reorder}}))setReorder(null);
  }
  function openItem(p){
    const x=p?.draft, a=p?.actual, original=a?originalCopy(a):{};
    const copy={names:{...original.names,...x?.copy?.names},descriptions:{...original.descriptions,...x?.copy?.descriptions}};
    setEditId(p?.id||'new');setEdit({...blank(),kind:x?.kind||(a?'existing':'new'),category:p?.category||filter||'',image:p?.image||'',initialImage:p?.image||'',
      price:x?.price_cents==null?(a?.price??''):String(x.price_cents/100),names:copy.names||{},descriptions:copy.descriptions||{},tags:x?.tags??oldTags[p?.id]??[],
      hidden:p?.hidden===true,facts:productFactsForm(qrProductFacts(doc,branch,p?.id))});
  }
  async function write(next,publish=false){
    if(busy||!loaded)return false;
    setBusy(true);setStatus('');
    try{
      const {data,error}=await supabase.rpc(extraMenu?'rms_extra_qr_save':'rms_qr_builder_save',{p_branch:branch,p_revision:rev,p_document:next,p_publish:publish});
      if(error||!Number.isInteger(data))throw error||Error('Сохранение не подтверждено');
      setDoc(next);setRev(data);if(publish)setLiveRev(data);
      extraMenu?.onSaved?.(Object.keys(next.items||{}).length,publish);
      setStatus(publish?'Меню '+(extraMenu?.name||branch)+' опубликовано.':'Черновик сохранён.');return true;
    }catch(e){setStatus(errText(e));return false;}finally{setBusy(false);}
  }
  async function saveCategory(e){
    e.preventDefault();const names=texts(catNames);if(!Object.keys(names).length){setStatus('Укажи название категории.');return;}
    const id=categoryId||'cat:'+crypto.randomUUID();
    if(await write({...doc,categories:{...doc.categories,[id]:{names}}})){chooseCategory(id);setCategoryId('');setCatNames({});}
  }
  async function removeCategory(e){
    e.preventDefault();
    if(!pendingDelete||busy||reorder)return;
    const {source,destination}=pendingDelete;
    const planned=qrBuilderDeleteCategory({doc,base,source,destination});
    if(planned.error){setStatus(planned.error);return;}
    if(await write(planned.document)){
      chooseCategory(destination);
      if(filter===source)setFilter(destination);
      if(edit.category===source)setEdit(current=>({...current,category:destination}));
      if(categoryId===source){setCategoryId('');setCatNames({});}
    }
  }
  async function saveItem(e){
    e.preventDefault();if(photoBusy)return;const names=texts(edit.names),price=cents(edit.price);
    if(!Object.keys(names).length||!cats.has(edit.category)){setStatus('Нужны название и категория.');return;}
    if(edit.kind==='new'&&price===null){setStatus('Укажи корректную цену в AZN.');return;}
    const photo=qrPositionPhotoEdit(edit.image,edit.initialImage);
    if(photo.error){setStatus(photo.error);return;}
    const id=editId==='new'?crypto.randomUUID():editId;
    const first=byId.get(id), original=first?originalCopy(first):{};
    const tried=parseProductFacts(edit.facts);
    if(tried.error){setStatus(tried.error);return;}
    const before=parseProductFacts(productFactsForm(qrProductFacts(doc,branch,id))).value;
    const nextFacts=JSON.stringify(before)===JSON.stringify(tried.value)?doc.product_facts:
      {...doc.product_facts,[productFactsKey(branch,id)]:tried.value};
    const changed=(values,base={})=>Object.fromEntries(Object.entries(values).filter(([l,value])=>edit.kind==='new'||value!==String(base[l]||'').trim()));
    const descriptions=Object.fromEntries(locales.filter(l=>Object.hasOwn(edit.descriptions,l)).map(l=>[l,String(edit.descriptions[l]).trim()]));
    const entry={kind:edit.kind,
      ...(edit.kind==='new'||edit.category!==first?.category?{category:edit.category}:{}),
      ...(photo.legacy ? (doc.items[id]?.image ? {image:doc.items[id].image} : {}) :
         (edit.kind==='new'||photo.value!==edit.initialImage||doc.items[id]?.image ? {image:photo.value} : {})),
      copy:{names:changed(names,original.names),descriptions:changed(descriptions,original.descriptions)},tags:tagCodes(edit.tags),
      ...(edit.kind==='new'?{price_cents:price,hidden:edit.hidden===true}:{})};
    const oldCategory=doc.items[id]?.category||first?.category||'';
    if(await write({...doc,items:{...doc.items,[id]:entry},product_facts:nextFacts,order:qrBuilderTransferOrder(doc.order,id,oldCategory,edit.category)})){setEditId('');if(filter)setFilter(edit.category);}
  }
  const [offerEdit,setOfferEdit]=useState(null);
  const o=offerEdit||doc.offer||emptyOffer();
  const offerProduct=useMemo(()=>qrBuilderOverlay(base,doc,branch,{allowNew:Boolean(extraMenu)}).find(p=>p.id===o.product_id&&p.is_available!==false&&!p.is_stopped),[base,doc,branch,o.product_id]);
  function updateOffer(patch){setOfferEdit({...o,...patch});}
  async function saveOffer(e){
    e.preventDefault();
    const item=products.find(p=>p.id===o.product_id&&!p.hidden);
    if(o.enabled&&(!item||!(qrBuilderImage(o.image)||item.image))){setStatus('Выбери видимое блюдо с фото или добавь фото для показа.');return;}
    if(o.image&&!qrBuilderImage(o.image)){setStatus('Фото: укажи адрес HTTPS.');return;}
    const next={...o,seconds:Number(o.seconds),image:o.image.trim(),titles:texts(o.titles),descriptions:texts(o.descriptions)};
    if(await write({...doc,offer:next}))setOfferEdit(null);
  }
  const [winterEdit,setWinterEdit]=useState(null);
  const [winterCategory,setWinterCategory]=useState('');
  const [winterQuery,setWinterQuery]=useState('');
  const winterOverlay=useMemo(()=>(extraMenu||branch==='BC5')?qrBuilderOverlay(base,doc,branch,{allowNew:Boolean(extraMenu)}):[],[base,doc,branch]);
  const w=winterEdit||winterSloganForm(winterOverlay,doc.winter_featured||cleanWinterFeatured({}));
  const winterById=useMemo(()=>new Map(winterOverlay.map(p=>[p.id,p])),[winterOverlay]);
  const winterChoices=(extraMenu||branch==='BC5')?products.map(p=>{
    const item=winterById.get(p.id);
    const names=locales.map(l=>item?.menuBuilderCopy?.names?.[l]||item?.snapshotCopy?.[l]?.name||'');
    const issues=[];
    if(p.hidden)issues.push('скрыто');
    else if(!item||item.is_available===false||item.is_stopped)issues.push('недоступно');
    if(!p.hidden&&item&&!qrBuilderImage(item.image))issues.push('нет фото');
    return {...p,item,names,issues};
  }):[];
  const query=winterQuery.trim().toLocaleLowerCase('ru');
  const winterResults=winterChoices.filter(p=>(!winterCategory||p.category===winterCategory)&&(!query||[p.name,...p.names,cats.get(p.category)].some(n=>String(n||'').toLocaleLowerCase('ru').includes(query))));
  const winterProduct=winterById.get(w.product_id);
  function updateWinter(patch){setWinterEdit({...w,...patch});}
  async function saveWinter(e){
    e.preventDefault();
    const next=cleanWinterFeatured(w.enabled?{...w,restore_classic:false}:w);
    if(next.enabled&&!qrWinterFeatured(winterOverlay,next,'ru',[],{allowAnyBranch:Boolean(extraMenu)})){
      setStatus('Выбери видимое и доступное блюдо с фото. Если добавляешь лозунг, максимум 110 символов для каждого языка.');
      return;
    }
    if(await write({...doc,winter_featured:next}))setWinterEdit(null);
  }
  const pendingRevision=rev!==liveRev;
  const stateLabel=!loaded?'Меню не загружено':pendingRevision?'Есть неопубликованный черновик':!rev?(extraMenu?'Новое меню · не опубликовано':'Действующее меню без изменений'):'Опубликовано';
  return <>
    <div className="qb-command-bar">
      <div className="qb-command-info">
        {!loadingMenu&&<span className="qb-pub-state" data-pending={pendingRevision}><span aria-hidden="true"/>{stateLabel}</span>}
        {loaded&&<span className="qb-command-count">{products.length} поз. · {cats.size} кат.</span>}
      </div>
      <button type="button" className="small primary qb-publish" disabled={!loaded||busy||hasUnstoredOrder||Boolean(pendingDelete)||!pendingRevision} onClick={()=>write(doc,true)}>
        <CloudUpload size={17} aria-hidden="true"/> Опубликовать {extraMenu?.name||branch}
      </button>
    </div>
    <div className="qb-workspace">
      <nav className="qb-studio-nav" aria-label="Конструктор">
        {visibleWorkspace.map(({id,label,icon:Icon})=><button key={id} type="button" className="qb-nav-button" aria-pressed={tab===id}
          disabled={busy||hasUnstoredOrder&&id!=='categories'} onClick={()=>{setDeleteIntent(null);if(id==='schedule')setScheduleCategory('');if(id==='categories'&&!hasUnstoredOrder)chooseCategory('');setTab(id);}}>
          <Icon size={17} aria-hidden="true"/><span>{id==='qr-code'?printLabel:label}</span><ChevronRight size={13} className="qb-nav-chevron" aria-hidden="true"/>
        </button>)}
        <p>Сохраняй правки в черновик. Гости увидят их только после публикации.</p>
      </nav>
      <div className="qb-content">
        <div role={!loaded&&status?'alert':'status'} className="qb-status" data-has-message={Boolean(status)}>{status}</div>
        {loadingMenu&&<RmsLoading label="Загрузка меню…"/>}
        {extraMenu&&!loaded&&!loadingMenu&&<button type="button" className="small" onClick={()=>setLoadAttempt(n=>n+1)}>Повторить загрузку</button>}
    {loaded&&tab==='preview'&&<React.Suspense fallback={<RmsLoading label="Загрузка предпросмотра…"/>}>
      {extraMenu?<ExtraGuestPreview id={branch} draft={{branch_name:extraMenu.name,document:doc}}/>:
        <BranchGuestPreview branch={branch} draft={doc} name={branchName}/>}
    </React.Suspense>}
    {tab==='qr-code'&&printPanel}
    {hasFeedback&&loaded&&tab==='info'&&(extraMenu||doc.venue_info||venueFallback?
      <QRExtraInfoEditor value={doc.venue_info??venueFallback?.data} busy={busy} onSave={venue_info=>write({...doc,venue_info})}/>:
      <RmsLoading label="Загрузка информации…"/>)}
    {hasFeedback&&loaded&&tab==='ratings'&&<QRExtraRatingsEditor enabled={doc.ratings_enabled===true} busy={busy} onSave={ratings_enabled=>write({...doc,ratings_enabled})}/>}
    {loaded&&tab==='schedule'&&<QRDisplayScheduleEditor key={scheduleCategory} focusCategory={scheduleCategory} categories={[...cats]} newItems={scheduleNewItems} offers={scheduleOffers}
      schedule={doc.display_schedule} busy={busy} onSave={schedule=>write({...doc,display_schedule:schedule})}/>}
    {loaded&&tab==='categories'&&<>
      {!activeCategory&&<section className="qb-form" aria-label="Список категорий">
        <div className="qb-toolbar"><h4>Все категории · {categoryIds.length}</h4>
          <button type="button" className="small" disabled={busy||hasUnstoredOrder} onClick={()=>{setCategoryForm(!categoryForm);setCategoryId('');setCatNames({});}}><Plus size={16} aria-hidden="true"/> Новая категория</button>
        </div>
        {categoryIds.length>1&&<p className="qb-order-help">Перетащи категорию или используй стрелки. Нажми на название, чтобы открыть её позиции.</p>}
        {categoryOrder&&<div className="qb-toolbar">
          <button type="button" className="small primary" disabled={busy} onClick={saveCategoryOrder}>Сохранить порядок категорий</button>
          <button type="button" className="small" disabled={busy} onClick={()=>setCategoryOrder(null)}>Отменить перестановку</button>
        </div>}
        <ol className="qb-list qb-order-list qb-category-list">{categoryIds.map((id,index)=><li key={id} data-dragging={dragging===id} data-over={over===id&&dragging!==id}
          onDragOver={e=>{if(dragging){e.preventDefault();e.dataTransfer.dropEffect='move';setOver(id);}}}
          onDrop={e=>{if(dragging){e.preventDefault();moveCategory(dragging,id);}}}>
          <span className="qb-order-grip" draggable={!busy&&categoryIds.length>1} title="Тяни вверх или вниз"
            onDragStart={e=>{e.dataTransfer.setData('text/plain',id);e.dataTransfer.effectAllowed='move';setDragging(id);}}
            onDragEnd={()=>{setDragging('');setOver('');}}><GripVertical size={18} aria-hidden="true"/></span>
          <span className="qb-order-index">{index+1}</span>
          <button type="button" className="qb-category-open qb-order-name" disabled={busy||hasUnstoredOrder} onClick={()=>chooseCategory(id)}>
            <span><b>{cats.get(id)}</b><small>{products.filter(p=>p.category===id).length} поз.</small></span><ChevronRight size={16} aria-hidden="true"/>
          </button>
          <div className="qb-order-buttons">
            <button type="button" className="small" aria-label={'Поднять категорию: '+cats.get(id)} disabled={busy||index===0} onClick={()=>moveCategory(id,categoryIds[index-1])}><ArrowUp size={15}/></button>
            <button type="button" className="small" aria-label={'Опустить категорию: '+cats.get(id)} disabled={busy||index===categoryIds.length-1} onClick={()=>moveCategory(id,categoryIds[index+1])}><ArrowDown size={15}/></button>
          </div>
        </li>)}</ol>
        {!categoryIds.length&&<p>Категорий пока нет.</p>}
      </section>}
      {categoryForm&&<form className="qb-form" onSubmit={saveCategory}><h4>{categoryId?'Редактировать свою категорию':'Новая категория'}</h4>
      <Localized label="Название" value={catNames} onChange={setCatNames} limit={100}/>
      <div><button type="submit" className="small primary" disabled={busy||hasUnstoredOrder||Boolean(pendingDelete)}>Сохранить в черновик</button><button type="button" className="small" onClick={()=>{setCategoryForm(false);setCategoryId('');setCatNames({});}}>Отмена</button></div></form>}
      {!activeCategory&&archivedCategories.length>0&&<details className="qb-form"><summary>Убранные пустые категории ({archivedCategories.length})</summary>
        {archivedCategories.map(([id,name])=><div className="qb-row" key={id}><span>{name}</span><button type="button" className="small" disabled={busy||hasUnstoredOrder||Boolean(pendingDelete)} onClick={async()=>{if(await write(qrBuilderRestoreSourceCategory(doc,id)))chooseCategory(id);}}>Восстановить</button></div>)}
      </details>}
      {activeCategory&&<section className="qb-form qb-category-items" aria-label="Позиции в категории">
        <div className="qb-toolbar"><button type="button" className="small" disabled={busy||hasUnstoredOrder} onClick={()=>chooseCategory('')}>← Все категории</button>
          {activeCategory&&<button type="button" className="small" disabled={busy||Boolean(reorder)||Boolean(pendingDelete)} onClick={()=>{setScheduleCategory(activeCategory);setTab('schedule');}}>Время показа</button>}
          {doc.categories[activeCategory]&&<button type="button" className="small" disabled={busy||Boolean(reorder)||Boolean(pendingDelete)} onClick={()=>{setCategoryForm(true);setCategoryId(activeCategory);setCatNames(doc.categories[activeCategory].names);}}>Редактировать название</button>}
          <button type="button" className="small" disabled={busy||Boolean(reorder)||Boolean(pendingDelete)||!activeCategory} onClick={()=>{setFilter(activeCategory);setSearch('');openItem({id:'new',category:activeCategory});setTab('items');}}>+ Позиция в категории</button>
          {activeCategory&&<button type="button" className="small qb-delete-action" disabled={busy||Boolean(reorder)||!canRemoveCategory||Boolean(pendingDelete)} aria-describedby={!canRemoveCategory?'qb-category-protected':undefined} onClick={()=>setDeleteIntent({source:activeCategory,destination:''})}>Удалить категорию</button>}</div>
        {activeCategory&&!canRemoveCategory&&<p className="qb-order-help" id="qb-category-protected">Из исходной категории сначала нужно перенести все позиции, включая скрытые. После этого её можно убрать.</p>}
        {pendingDelete&&<form className="qb-form qb-category-delete" aria-label="Подтверждение удаления категории" onSubmit={removeCategory}>
          <h4>Удалить категорию «{cats.get(activeCategory)}»?</h4>
          {visibleCategoryProducts.length>0?<>
            <p>Все позиции ({visibleCategoryProducts.length}), включая скрытые, будут перенесены в конец выбранной категории в текущем порядке. Ни одно блюдо не удалится.</p>
            {deleteDestinations.length>0?<label>Куда перенести позиции<select required autoFocus value={pendingDelete.destination} disabled={busy} onChange={e=>setDeleteIntent({...pendingDelete,destination:e.target.value})}><option value="">Выбрать категорию</option>{deleteDestinations.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>:<p>Сначала создай другую категорию для переноса.</p>}
          </> :<p>{doc.categories[activeCategory]?'Категория пуста. Ни одно блюдо не удалится.':'Пустая категория уйдёт из конструктора. Исходное меню не изменится, категорию можно восстановить.'}</p>}
          <p className="qb-order-help">Правка сохранится в черновик. Гости увидят её только после публикации меню {branch}.</p>
          <div className="qb-row"><button type="button" className="small" autoFocus={!visibleCategoryProducts.length||!deleteDestinations.length} disabled={busy} onClick={()=>setDeleteIntent(null)}>Отмена</button>
            <button type="submit" className="small qb-delete-action" disabled={busy||(visibleCategoryProducts.length>0&&!pendingDelete.destination)}>{visibleCategoryProducts.length>0?'Перенести и удалить в черновике':'Удалить в черновике'}</button></div>
        </form>}
        <h4>{cats.get(activeCategory)} · {visibleCategoryProducts.length}</h4>
        {visibleCategoryProducts.length>1&&<p className="qb-order-help">Потяни за ручку слева или воспользуйся стрелками. Сохрани порядок в черновик, затем опубликуй меню.</p>}
        {!visibleCategoryProducts.length&&<p>В этой категории пока нет блюд. Добавь позицию или перенеси сюда существующую через поле «Категория».</p>}
        <ol className="qb-list qb-order-list">{visibleCategoryProducts.map((p,index)=><li key={p.id} data-dragging={dragging===p.id} data-over={over===p.id&&dragging!==p.id}
          onDragOver={e=>{if(dragging){e.preventDefault();e.dataTransfer.dropEffect='move';setOver(p.id);}}}
          onDrop={e=>{if(dragging){e.preventDefault();moveRow(dragging,p.id);}}}>
          <span className="qb-order-grip" draggable={!busy&&!pendingDelete&&visibleCategoryProducts.length>1} title="Тяни вверх или вниз"
            onDragStart={e=>{e.dataTransfer.setData('text/plain',p.id);e.dataTransfer.effectAllowed='move';setDragging(p.id);}}
            onDragEnd={()=>{setDragging('');setOver('');}}><GripVertical size={18} aria-hidden="true"/></span>
          <span className="qb-order-index">{index+1}</span><span className="qb-order-name"><b>{p.name}</b>{p.hidden&&<small>Скрыто</small>}</span>
          <div className="qb-order-buttons"><button type="button" className="small" aria-label={p.name+': выше'} disabled={busy||Boolean(pendingDelete)||index===0} onClick={()=>moveRow(p.id,visibleCategoryProducts[index-1].id)}><ArrowUp size={15}/></button>
          <button type="button" className="small" aria-label={p.name+': ниже'} disabled={busy||Boolean(pendingDelete)||index===visibleCategoryProducts.length-1} onClick={()=>moveRow(p.id,visibleCategoryProducts[index+1].id)}><ArrowDown size={15}/></button></div>
          <button type="button" className="small" disabled={busy||Boolean(reorder)||Boolean(pendingDelete)} onClick={()=>showCategoryItem(p)}>Редактировать</button></li>)}</ol>
        {reorder&&<div className="qb-toolbar"><button type="button" className="small primary" disabled={busy} onClick={saveOrder}>Сохранить порядок в черновик</button><button type="button" className="small" disabled={busy} onClick={()=>setReorder(null)}>Отменить перестановку</button></div>}
      </section>}</>}
    {loaded&&tab==='items'&&<><div className="qb-item-tools"><label><span><Search size={14} aria-hidden="true"/> Поиск позиции</span><input type="search" placeholder="Название блюда или категория" value={search} onChange={e=>{setSearch(e.target.value);setLimit(35);}}/></label><label>Категория<select value={filter} onChange={e=>{setFilter(e.target.value);setLimit(35);}}><option value="">Все категории</option>{[...cats].map(([id,n])=><option key={id} value={id}>{n}</option>)}</select></label><button className="small primary" type="button" onClick={()=>openItem()}><Plus size={16} aria-hidden="true"/> Новая позиция</button></div>
      {editId&&<form className="qb-form qb-item-editor" tabIndex={-1} ref={editorForm} onSubmit={saveItem}><h4>{editId==='new'?'Новая позиция':qrBuilderText(edit.names,'ru')}</h4>
        <Localized label="Название" value={edit.names} onChange={names=>setEdit({...edit,names})}/>
        <Localized label="Описание" value={edit.descriptions} onChange={descriptions=>setEdit({...edit,descriptions})} large limit={2000}/>
        <fieldset><legend>Параметры блюда</legend>
          <div className="qb-row">
            <label>Калорийность, ккал<input type="number" min="0" max="9999" step="1" value={edit.facts.calories} onChange={e=>setEdit(s=>({...s,facts:{...s.facts,calories:e.target.value}}))}/></label>
            <label>Время приготовления, мин<input placeholder="10 или 10–15" maxLength="12" value={edit.facts.preparationMinutes} onChange={e=>setEdit(s=>({...s,facts:{...s.facts,preparationMinutes:e.target.value}}))}/></label>
          </div>
          <label><input type="checkbox" checked={edit.facts.approximate} onChange={e=>setEdit(s=>({...s,facts:{...s.facts,approximate:e.target.checked}}))}/> Приблизительная калорийность</label>
          <Localized label="Аллергены" value={edit.facts.allergens} onChange={allergens=>setEdit(s=>({...s,facts:{...s.facts,allergens}}))} large limit={240}/>
        </fieldset>
        <div className="qb-row"><label>Категория<select value={edit.category} onChange={e=>setEdit({...edit,category:e.target.value})}><option value="">Выбрать</option>{[...cats].map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
          <label>Цена, AZN<input value={edit.price} inputMode="decimal" disabled={edit.kind!=='new'} onChange={e=>setEdit({...edit,price:e.target.value})}/></label>
          <label>Адрес фото<input value={edit.image} placeholder="Адрес фото RMS Pro" disabled={photoBusy} onChange={e=>setEdit({...edit,image:e.target.value})}/></label></div>
         <QRPositionPhoto key={editId} source={edit.image} name={qrBuilderText(edit.names,'ru')} disabled={busy} onBusy={setPhotoBusy} onUpload={image=>setEdit(current=>({...current,image}))}/>
        <fieldset className="qb-tags"><legend>Бирки</legend>{Object.entries(tagLabels).map(([k,v])=><label className="qb-tag-option" key={k}><QRPaperTag code={k}/><input aria-label={v} type="checkbox" checked={edit.tags.includes(k)} onChange={e=>setEdit({...edit,tags:e.target.checked?[...edit.tags,k]:edit.tags.filter(x=>x!==k)})}/></label>)}</fieldset>
        {edit.kind==='new'&&<label><input type="checkbox" checked={edit.hidden} onChange={e=>setEdit({...edit,hidden:e.target.checked})}/> Скрыть позицию</label>}
        <div><button type="submit" className="small primary" disabled={busy||photoBusy}>Сохранить в черновик</button> <button type="button" className="small" onClick={()=>setEditId('')}>Закрыть</button></div></form>}
      <div className="qb-item-results"><span>Позиции меню</span><small>{Math.min(limit,matching.length)} из {matching.length}</small></div>
      <ul className="qb-list qb-item-list">{matching.slice(0,limit).map(p=><li key={p.id} data-editing={editId===p.id}>
        <span className="qb-item-glyph" aria-hidden="true"><Utensils size={16}/></span>
        <span className="qb-item-copy"><b>{p.name}</b><small>{cats.get(p.category)||p.category}</small></span>
        <span className="qb-item-tags">{p.hidden&&<span data-hidden="true">Скрыто</span>}{tagsForProduct({categoryNames:{ru:cats.get(p.category)}},p.draft?.tags??oldTags[p.id]).map(k=><span key={k}>{tagLabels[k]}</span>)}</span>
        <button type="button" className="small qb-edit-action" onClick={()=>{if(editId===p.id){editorForm.current?.scrollIntoView({block:'start'});editorForm.current?.focus({preventScroll:true});}else openItem(p);}}>Редактировать</button></li>)}</ul>
      {!matching.length&&<p className="qb-empty">Позиции не найдены. Попробуй изменить запрос или выбрать другую категорию.</p>}
      {matching.length>limit&&<button type="button" className="small qb-more" onClick={()=>setLimit(n=>n+35)}>Показать ещё</button>}</>}
    {loaded&&(extraMenu||branch==='BC5')&&tab==='winter'&&<form className="qb-form" onSubmit={saveWinter}>
      <h4>Шапка QR-меню BC5</h4>
      <p>Фото берётся из карточки. Лозунг необязателен: если поле языка пустое, гости увидят фото без лозунга. Без новой настройки остаётся текущая шапка с глинтвейном. Чтобы вернуть классическую шапку, отключи или очисти выбор, сохрани черновик и опубликуй BC5.</p>
      <label><input type="checkbox" checked={w.enabled} disabled={busy} onChange={e=>updateWinter({enabled:e.target.checked,restore_classic:!e.target.checked})}/> Показывать выбранное блюдо</label>
      <div className="qb-row">
        <label>Категория блюд<select value={winterCategory} onChange={e=>setWinterCategory(e.target.value)}>
          <option value="">Все категории</option>{[...cats].map(([id,name])=><option key={id} value={id}>{name}</option>)}
        </select></label>
        <label>Поиск блюда<input type="search" value={winterQuery} onChange={e=>setWinterQuery(e.target.value)}/></label>
        <label>Блюдо<select value={w.product_id} disabled={busy} onChange={e=>updateWinter(e.target.value?{enabled:true,product_id:e.target.value,slogans:{},restore_classic:false}:{enabled:false,product_id:'',slogans:{},restore_classic:true})}>
          <option value="">Без блюда</option>
          {w.product_id&&!winterResults.some(p=>p.id===w.product_id)&&<option value={w.product_id} disabled>{winterChoices.find(p=>p.id===w.product_id)?.name||'Блюдо больше не в меню'}</option>}
          {winterResults.map(p=><option key={p.id} value={p.id} disabled={Boolean(p.issues.length)}>{p.name} · {cats.get(p.category)||p.category}{p.issues.length?' ('+p.issues.join(', ')+')':''}</option>)}
        </select></label>
      </div>
      <p>Найдено позиций: {winterResults.length} из {winterChoices.length}. Недоступные позиции видны в списке с причиной.</p>
      <div><button type="button" className="small" disabled={busy} onClick={()=>updateWinter({enabled:false,product_id:'',slogans:{},restore_classic:true})}>Вернуть исходную шапку</button>{w.restore_classic&&<p>Исходная шапка выбрана. Сохрани черновик и опубликуй BC5.</p>}</div>
      {w.enabled&&winterProduct&&<img width="160" src={winterProduct.image} alt="Фото выбранного блюда из меню"/>}
      {w.enabled&&winterProduct&&<div className="qb-languages"><b>Полный лозунг (необязательно)</b>{['ru','en','az'].map(l=><label key={l}>{l.toUpperCase()}<input aria-label={'Полный лозунг '+l.toUpperCase()} maxLength={winterSloganLimit} value={w.slogans?.[l]||''} onChange={e=>updateWinter({slogans:{...w.slogans,[l]:e.target.value}})}/></label>)}</div>}
      <div><button type="submit" className="small primary" disabled={busy}>Сохранить в черновик</button></div>
    </form>}
    {loaded&&tab==='offer'&&<div className="qb-offer-layout"><form className="qb-form" onSubmit={saveOffer}><h4>Заставка при открытии QR</h4><p>Фотография заполняет экран. Заставка исчезает сама либо по нажатию.</p>
      <label className="qb-offer-enabled"><input type="checkbox" checked={o.enabled} onChange={e=>updateOffer({enabled:e.target.checked})}/> Показывать гостям</label>
      <div className="qb-row"><label>Блюдо<select value={o.product_id} onChange={e=>updateOffer({product_id:e.target.value})}><option value="">Выбрать</option>{products.filter(p=>!p.hidden).map(p=><option key={p.id} value={p.id}>{p.name} · {cats.get(p.category)}</option>)}</select></label><label>Секунд<input type="number" min="3" max="12" required value={o.seconds} onChange={e=>updateOffer({seconds:e.target.value})}/></label>
      <label>Отдельное фото, необязательно<input value={o.image} placeholder="По умолчанию фото блюда" onChange={e=>updateOffer({image:e.target.value})}/></label></div>
      <Localized label="Заголовок, необязательно" value={o.titles} onChange={titles=>updateOffer({titles})}/>
      <Localized label="Текст, необязательно" value={o.descriptions} onChange={descriptions=>updateOffer({descriptions})} large limit={400}/>
      <div><button type="submit" className="small primary" disabled={busy}>Сохранить в черновик</button></div>
    </form><QROpeningOfferPreview settings={o} product={offerProduct}/></div>}
      </div>
    </div>
  </>;
}
