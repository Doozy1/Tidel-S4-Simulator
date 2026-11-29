'use strict';
// Generic renderer. No device-specific screen IDs, routes, or values are defined here.
const $=id=>document.getElementById(id);
let data=null,screens=new Map(),start='',sourceName='',current='',draft=new Map(),saved=new Map(),entryIndex=new Map(),toastTimer,previousFocus;
const picker=$('screen-picker');
const controls=new Set(['Navigation','Action']);
const editorKinds=new Set(['choice','number','text']);
const actionKinds=new Set(['navigate','commit','discard','back','notice','noop']);
const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const isScalar=v=>typeof v==='string'||typeof v==='boolean'||(typeof v==='number'&&Number.isFinite(v));
const validInt=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
function validate(d){
  const errors=[],warnings=[],ids=new Map(),keys=new Set();
  if(!d||!Array.isArray(d.screens)||!d.screens.length)throw Error('JSON must contain a non-empty screens array.');
  for(const s of d.screens){
    if(!s||typeof s.id!=='string'||!s.id.trim()||typeof s.title!=='string'||!Array.isArray(s.entries)){errors.push('Every screen needs a nonempty id, a title and an entries array.');continue}
    if(ids.has(s.id))errors.push('Duplicate screen ID: '+s.id);ids.set(s.id,s);
  }
  const target=(id,where)=>{if(id!=null&&id!==''&&!ids.has(id))errors.push(where+': unknown screen '+id)};
  const roots=d.screens.filter(s=>s&&!s.parent);
  const initial=d.start_screen??roots[0]?.id;
  if(!ids.has(initial))errors.push('Missing start screen; define start_screen or a root with an empty parent.');
  if(d.session?.login_screen)target(d.session.login_screen,'session login_screen');
  if(!d.start_screen&&roots.length>1)warnings.push('Multiple roots; using the first root.');
  for(const s of ids.values()){
    target(s.parent,s.id+' parent');
    let seen=new Set(),p=s;while(p){if(seen.has(p.id)){errors.push('Parent cycle at '+s.id);break}seen.add(p.id);p=ids.get(p.parent)}
    if(s.layout){for(const k of ['columns','control_columns'])if(has(s.layout,k)&&!validInt(s.layout[k],1,8))errors.push(s.id+': invalid '+k);if(has(s.layout,'button_height')&&!(typeof s.layout.button_height==='number'&&s.layout.button_height>=2&&s.layout.button_height<=35))errors.push(s.id+': invalid button_height')}
    for(const [i,e] of s.entries.entries()){
      const where=s.id+' entry '+(i+1);
      if(!e||typeof e.label!=='string'||typeof e.type!=='string'){errors.push(where+': label and type required');continue}
      target(e.destination,where);const k=e.id??`${s.id}:${i+1}`;if(typeof k!=='string'||!k||keys.has(k))errors.push(where+': invalid or duplicate entry ID '+k);keys.add(k);
      if(e.action){if(e.action.session&&!['login','logout'].includes(e.action.session))errors.push(where+': invalid session action');if(!actionKinds.has(e.action.kind))errors.push(where+': unsupported action kind');target(e.action.destination,where+' action');if(e.action.kind==='navigate'&&!e.action.destination&&!e.destination)errors.push(where+': navigate requires a destination');}
      if(e.placement){const p=e.placement;if(p.area&&!['body','controls'].includes(p.area))errors.push(where+': invalid placement area');for(const k of ['row','column','span'])if(has(p,k)&&!validInt(p[k],1,20))errors.push(where+': invalid placement '+k);}
      if(e.editor){const a=e.editor;if(e.destination||e.action)errors.push(where+': editor cannot be combined with destination/action');if(!editorKinds.has(a.kind)){errors.push(where+': unsupported editor kind');continue}
        if(!isScalar(a.value))errors.push(where+': editor.value must be a string, finite number or boolean');
        if(a.kind==='choice'){
          if(!Array.isArray(a.options)||!a.options.length)errors.push(where+': choice options required');
          else{const vals=new Set();for(const o of a.options){if(!o||!isScalar(o.value)||typeof o.label!=='string')errors.push(where+': each option requires scalar value and label');else{if(vals.has(o.value))errors.push(where+': duplicate option value');vals.add(o.value)}}if(!vals.has(a.value))errors.push(where+': current value is not in options')}
        }else if(a.kind==='number'){
          if(typeof a.value!=='number'||['min','max','step'].some(k=>has(a,k)&&!(typeof a[k]==='number'&&Number.isFinite(a[k])))||(has(a,'step')&&a.step<=0)||(has(a,'min')&&has(a,'max')&&a.min>a.max)||(has(a,'min')&&a.value<a.min)||(has(a,'max')&&a.value>a.max))errors.push(where+': invalid number value or constraints');
        }else if(a.kind==='text'){
          if(typeof a.value!=='string'||['min_length','max_length'].some(k=>has(a,k)&&!validInt(a[k],0,10000))||(has(a,'min_length')&&has(a,'max_length')&&a.min_length>a.max_length)||(has(a,'min_length')&&a.value.length<a.min_length)||(has(a,'max_length')&&a.value.length>a.max_length))errors.push(where+': invalid text value or constraints');
        }
        if(!e.id)warnings.push(where+': assign a stable entry id before documenting edits.');
      }
    }
  }
  if(errors.length)throw Error(errors.slice(0,12).join('\n')+(errors.length>12?'\n… '+(errors.length-12)+' more errors':''));
  return {ids,initial,warnings};
}
function install(d,name){
  const checked=validate(d);data=d;screens=checked.ids;start=checked.initial;sourceName=name;draft.clear();saved.clear();entryIndex=new Map();
  for(const s of screens.values())for(const [i,e] of s.entries.entries())entryIndex.set(e,{key:e.id??`${s.id}:${i+1}`,screen:s});
  window.tidelConfig?.restoreSettings();picker.replaceChildren();for(const s of screens.values()){const o=document.createElement('option');o.value=s.id;o.textContent=resolveText(s.title);picker.append(o)}
  for(const id of ['home','reset','details','export','screen-picker'])$(id).disabled=false;
  navigate(start);if(checked.warnings.length)notice('Loaded with '+checked.warnings.length+' schema warning(s). See Screen details.');
}
function confirmReplace(run){if(draft.size)openDialog('Replace menu data',b=>paragraph(b,'Loading menu JSON clears unsaved edits. Compatible saved settings are restored from configuration. Continue?'),[['Cancel',closeDialog],['Continue',()=>{closeDialog();run()}]]);else run()}
function loadError(err){if(data){openDialog('JSON could not be loaded',b=>paragraph(b,err.message),[['Go Back',closeDialog]]);return}
  $('screen-title').textContent='Load menu data';const b=$('screen-body');b.className='screen-body settings';b.replaceChildren();const p=document.createElement('div');p.className='gap-message';p.textContent='Open tidel_menu_data.json using Load JSON, or serve this folder over HTTP. '+(location.protocol==='file:'?'Local browsers normally block automatic JSON fetches.':err.message);b.append(p,makeButton('Select JSON file',()=>$('json-file').click()));$('source-status').textContent='No menu data loaded';for(const id of ['home','reset','details','export','screen-picker'])$(id).disabled=true;
}
async function fetchData(){try{if(location.protocol==='file:')throw Error('Local file mode');const r=await fetch('./tidel_menu_data.json',{cache:'no-store'});if(!r.ok)throw Error('HTTP '+r.status+' loading tidel_menu_data.json');install(await r.json(),'tidel_menu_data.json (HTTP)')}catch(e){loadError(e)}}
$('load').onclick=()=>$('json-file').click();$('json-file').onchange=async()=>{const f=$('json-file').files[0];$('json-file').value='';if(!f)return;try{const d=JSON.parse(await f.text());validate(d);confirmReplace(()=>install(d,f.name+' (local file)'))}catch(e){loadError(e)}};
$('reload').onclick=()=>confirmReplace(()=>location.protocol==='file:'?$('json-file').click():fetchData());
function key(e){return entryIndex.get(e).key}
function branch(s){if(s.scope)return s.scope;let p=s;const seen=new Set();while(!seen.has(p.id)){seen.add(p.id);const parent=screens.get(p.parent);if(!parent||parent.screen_type!==s.screen_type||!['Settings','Permissions'].includes(s.screen_type))break;p=parent}return p.id}
function firstPage(s){let p=s;const seen=new Set([p.id]);while(true){const parent=screens.get(p.parent);if(!parent||seen.has(parent.id))return p.id;const link=parent.entries.find(e=>e.type==='Navigation'&&e.label==='More'&&!e.disabled&&(e.action?.destination||e.destination)===p.id);if(!link)return p.id;seen.add(parent.id);p=parent}}
function branchParent(s){return screens.get(branch(s))?.parent||s.parent||start}
function resolveText(t){return window.tidelConfig?.resolve(t)??t}
function path(s){let a=[],seen=new Set();while(s&&!seen.has(s.id)){seen.add(s.id);a.unshift(resolveText(s.title));s=screens.get(s.parent)}return a.join(' › ')}
function navigate(id){if(!screens.has(id))return;if(id===start)window.tidelConfig?.logout();closeDialog();clearTimeout(toastTimer);$('toast').hidden=true;current=id;render()}
function makeButton(label,cb,cls=''){const b=document.createElement('button');b.type='button';b.className='touch '+cls;b.textContent=label;b.onclick=cb;return b}
function notice(t){clearTimeout(toastTimer);$('toast').textContent=t;$('toast').hidden=false;toastTimer=setTimeout(()=>{$('toast').hidden=true},3000)}
function paragraph(b,t,small=false){const p=document.createElement(small?'small':'p');p.textContent=t;b.append(p);return p}
function closeDialog(){if(!$('overlay').hidden){$('overlay').hidden=true;if(previousFocus?.isConnected)previousFocus.focus()}}
function openDialog(title,build,actions){if($('overlay').hidden)previousFocus=document.activeElement;$('dialog-title').textContent=title;const b=$('dialog-body');b.replaceChildren();build(b);const a=$('dialog-actions');a.replaceChildren();for(const [label,fn] of actions)a.append(makeButton(label,fn));$('overlay').hidden=false;a.querySelector('button')?.focus()}
function value(e){const k=key(e);return draft.has(k)?draft.get(k).value:saved.has(k)?saved.get(k).value:e.editor?.value}
function rawDisplay(e){if(!e.editor||(!draft.has(key(e))&&!saved.has(key(e))))return e.label;const a=e.editor,v=value(e);if(Object.is(v,a.value))return e.label;const opt=a.kind==='choice'?a.options.find(o=>Object.is(o.value,v)):null;return opt?.display_label??(typeof a.display_template==='string'?a.display_template.replaceAll('{value}',String(v)).replaceAll('{label}',opt?.label??String(v)):opt?.label??String(v))}
function display(e){return resolveText(rawDisplay(e))}
function gap(s,e){openDialog(display(e),b=>{paragraph(b,e.type==='Setting'||e.type==='Permission'?'The displayed value is documented. Its available choices or input screen have not yet been documented.':'The button is documented, but its destination or operation has not yet been documented.');if(e.note)paragraph(b,e.note,true);paragraph(b,'No change or real operation performed. '+s.id+' · '+e.confidence,true)},[['Go Back',closeDialog]])}
function edit(s,e){const a=e.editor;let pending=value(e),field,error;let choiceButtons=[];
  openDialog(resolveText(a.title??e.label),b=>{
    if(a.description)paragraph(b,a.description,true);
    if(a.kind==='choice'){
      const grid=document.createElement('div');grid.className='choice-grid';const select=v=>{pending=v;for(const [o,btn] of choiceButtons){const active=Object.is(v,o.value);btn.classList.toggle('selected',active);btn.setAttribute('aria-pressed',String(active))}};
      for(const o of a.options){const btn=makeButton(resolveText(o.label),()=>select(o.value));choiceButtons.push([o,btn]);grid.append(btn)}b.append(grid);select(pending);
    }else{
      const label=document.createElement('label');label.htmlFor='editor-input';label.textContent=a.input_label??'Value';field=document.createElement('input');field.id='editor-input';field.type=a.kind==='number'?'number':'text';field.value=String(pending);if(a.kind==='number'){field.inputMode='decimal';field.step=String(a.step??'any');if(has(a,'min'))field.min=a.min;if(has(a,'max'))field.max=a.max}else{if(has(a,'min_length'))field.minLength=a.min_length;if(has(a,'max_length'))field.maxLength=a.max_length}b.append(label,field);
      if(a.kind==='number'&&a.keypad===true){const pad=document.createElement('div');pad.className='keypad';for(const c of ['1','2','3','4','5','6','7','8','9','Clear','0','⌫',...(a.step!=null&&a.step%1===0?[]:['.']),...(a.min<0?['−']:[])])pad.append(makeButton(c,()=>{if(c==='Clear')field.value='';else if(c==='⌫')field.value=field.value.slice(0,-1);else if(c==='−')field.value=String(-Number(field.value));else field.value+=c}));b.append(pad)}
    }
    error=document.createElement('p');error.className='editor-error';error.setAttribute('role','alert');b.append(error);
  },[[a.cancel_label??'Cancel',closeDialog],[a.apply_label??'Apply',()=>{
    if(field){if(a.kind==='number'){if(!field.value.trim()||!field.validity.valid||!Number.isFinite(field.valueAsNumber)){error.textContent='Enter a valid number within the documented limits.';return}pending=field.valueAsNumber}else{pending=field.value;if((has(a,'min_length')&&pending.length<a.min_length)||(has(a,'max_length')&&pending.length>a.max_length)){error.textContent='Text length is outside the documented limits.';return}}}
    draft.set(key(e),{value:pending,scope:branch(s)});closeDialog();render();
  }]]);
}
function commit(s,all=false){for(const [k,v] of draft)if(all||v.scope===branch(s)){saved.set(k,v);draft.delete(k)}window.tidelConfig?.persistSettings()}
function discard(s,all=false){for(const [k,v] of draft)if(all||v.scope===branch(s))draft.delete(k)}
function activate(s,e){
  if(e.disabled)return;
  if(e.action){const a=e.action,dest=a.destination||e.destination;if(a.session==='login'&&!window.tidelConfig?.login())return;if(a.session==='logout')window.tidelConfig?.logout();switch(a.kind){case 'navigate':navigate(dest);return;case 'commit':commit(s,a.all===true);if(dest)navigate(dest);else render();notice(a.message??'Session changes saved.');return;case 'discard':discard(s,a.all===true);if(dest)navigate(dest);else render();notice(a.message??'Draft changes discarded.');return;case 'back':navigate(dest||s.parent||start);return;case 'notice':notice(a.message??e.note??e.label);return;case 'noop':return}}
  if(e.destination){navigate(e.destination);return}
  if(e.editor){edit(s,e);return}
  // Generic compatibility behavior for controls whose result is not documented.
  if(controls.has(e.type)){
    if(e.label==='More'){navigate(firstPage(s));return}
    if(e.label==='Previous'){notice('No further documented destination.');return}
    if(e.label==='Save'||e.label==='Done'){commit(s);navigate(branchParent(s));notice('Simulator-only save; actual destination not documented.');return}
    if(e.label==='Cancel'){discard(s);navigate(branchParent(s));notice('Simulator-only cancel; actual destination not documented.');return}
    if(e.label==='Go Back'){navigate(s.parent||start);return}
  }
  gap(s,e)
}
function area(e){return e.placement?.area??(controls.has(e.type)?'controls':'body')}
function placement(b,e){const p=e.placement;if(!p)return;if(p.row)b.style.gridRow=String(p.row);if(p.column)b.style.gridColumn=p.column+(p.span?' / span '+p.span:'');else if(p.span)b.style.gridColumn='span '+p.span}
function render(){const s=screens.get(current);picker.value=s.id;$('screen-title').textContent=resolveText(s.title);$('breadcrumb').textContent=resolveText(s.path||path(s));for(const o of picker.options)o.textContent=resolveText(screens.get(o.value).title);$('source-status').textContent=`${s.id} · ${s.confidence??'Unspecified'} · ${screens.size} screens · ${draft.size} draft / ${saved.size} saved`;const b=$('screen-body'),n=$('screen-nav');b.replaceChildren();n.replaceChildren();b.className='screen-body';n.className='screen-nav';for(const x of [b,n]){x.style.removeProperty('--columns');x.style.removeProperty('--button-height')}
  const visible=s.entries.filter(e=>e.visible!==false),body=visible.filter(e=>area(e)==='body'),nav=visible.filter(e=>area(e)==='controls');
  if(s.screen_type==='Settings')b.classList.add('settings');else if(s.screen_type==='Permissions')b.classList.add('permissions');else if(body.length>6)b.classList.add('dense');
  if(nav.length===4)n.classList.add('four');if(nav.length>4){n.classList.add('custom-layout');n.style.setProperty('--columns',Math.min(8,nav.length))}
  if(s.layout?.columns){b.classList.add('custom-layout');b.style.setProperty('--columns',s.layout.columns)}if(s.layout?.control_columns){n.classList.add('custom-layout');n.style.setProperty('--columns',s.layout.control_columns)}if(s.layout?.button_height)b.style.setProperty('--button-height',s.layout.button_height+'cqw');
  for(const e of body){const btn=makeButton(display(e),()=>activate(s,e));btn.disabled=e.disabled===true;placement(btn,e);b.append(btn)}
  for(const e of nav){let cls='';if(!s.layout?.control_columns&&!e.placement){if(nav.length<3){if(['Go Back','Cancel'].includes(e.label))cls='right narrow';else if(nav.length===1||e===nav[0])cls='left'}else if(nav.length===3&&e.label==='Go Back')cls='right'}const btn=makeButton(display(e),()=>activate(s,e),cls);btn.disabled=e.disabled===true;placement(btn,e);n.append(btn)}
}
$('home').onclick=()=>navigate(start);picker.onchange=()=>navigate(picker.value);
$('reset').onclick=()=>openDialog('Reset simulator',b=>paragraph(b,'Clear all saved and draft setting edits and return to the start screen? User configuration is retained.'),[['Cancel',closeDialog],['Reset',()=>{draft.clear();saved.clear();window.tidelConfig?.persistSettings();navigate(start)}]]);
$('details').onclick=()=>{const s=screens.get(current);const warnings=validate(data).warnings;openDialog('Screen details',b=>{paragraph(b,resolveText(s.title));paragraph(b,`${s.id} · ${s.screen_type??'Menu'} · ${s.confidence??'Unspecified'}`);paragraph(b,'Data: '+sourceName,true);if(s.photos?.length)paragraph(b,'Source: '+s.photos.join(', '),true);if(s.note)paragraph(b,s.note,true);const missing=s.entries.filter(e=>!e.destination&&!e.action&&!e.editor);if(missing.length)paragraph(b,'Entries without documented destination, action or editor: '+missing.map(e=>e.label).join(' · '),true);if(warnings.length)paragraph(b,warnings.join('\n'),true)},[['Go Back',closeDialog]])};
$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('screen').requestFullscreen()}catch{notice('Fullscreen is unavailable in this browser.')}};
$('export').onclick=()=>{const json=JSON.stringify({source:sourceName,screen:current,saved:Object.fromEntries([...saved].map(([k,v])=>[k,v.value])),draft:Object.fromEntries([...draft].map(([k,v])=>[k,v.value]))},null,2);const url=URL.createObjectURL(new Blob([json],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='tidel-session-edits.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('overlay').hidden){e.preventDefault();closeDialog()}else if(e.key==='Tab'&&!$('overlay').hidden){const f=[...$('overlay').querySelectorAll('button:not(:disabled),input:not(:disabled),select,textarea')];if(e.shiftKey&&document.activeElement===f[0]){e.preventDefault();f.at(-1)?.focus()}else if(!e.shiftKey&&document.activeElement===f.at(-1)){e.preventDefault();f[0]?.focus()}}});
