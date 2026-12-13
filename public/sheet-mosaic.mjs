import {createSheetPacking} from './sheet-packing.mjs';
import {
 BENTO_COLUMNS,BENTO_SPANS,bentoPresets,defaultTileSpan,
 sheetModules,sheetAppearance,validateSheetAppearance,sheetBentoPreset,
 tileIds,treeFromOrder,reorderTile,removeTile,
 sheetModuleTone,sheetFieldTone,sheetThemeVariables,sheetToneDefaults
} from '../sheet-layout.mjs';

const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const directions={left:'à esquerda',right:'à direita',top:'acima',bottom:'abaixo',center:'trocar posições',before:'antes',after:'depois'};
const toneNames={attributes:'Atributos',resources:'Recursos',skills:'Perícias',abilities:'Habilidades',dice:'Dados e rolagens',story:'História e notas'};
const spanLabels={3:'1/4',4:'1/3',6:'1/2',8:'2/3',9:'3/4',12:'Cheia'};
const variantLabels={default:'Padrão',kpi:'KPI destaque',minimal:'Minimalista',accent:'Destaque'};
const heightLabels={auto:'Automática',sm:'Compacta',md:'Média',lg:'Alta'};
const categoryLabels={composite:'Blocos compostos',action:'Ação e jogo',extra:'Abas integradas',individual:'Campos individuais (KPI)'};

export {sheetFieldTone};
export function sheetThemeStyle(state,character){
 return Object.entries(sheetThemeVariables(sheetAppearance(state,character).options)).map(([key,value])=>key+':'+value).join(';');
}
export function dropEdge(rect,x,y){
 const px=(x-rect.left)/rect.width,py=(y-rect.top)/rect.height;
 const distances=[['left',px],['right',1-px],['top',py],['bottom',1-py]].sort((a,b)=>a[1]-b[1]);
 return distances[0][1]<.27?distances[0][0]:'center';
}
function snapBentoSpan(raw){
 let best=BENTO_SPANS[0],diff=Infinity;
 for(const candidate of BENTO_SPANS){
  const d=Math.abs(candidate-raw);
  if(d<diff){diff=d;best=candidate;}
 }
 return best;
}

export function renderSheetMosaic(state,character,appearance,{editing=false,renderModule}={}){
 const catalog=new Map(sheetModules(state,character).map(module=>[module.id,module]));
 const ids=tileIds(appearance.tree);
 const o=appearance.options;

 function leaf(id){
  const module=catalog.get(id);
  if(!module)return '';
  const style=appearance.tiles[id]||{};
  const title=style.title||module.title;
  const tone=sheetModuleTone(id,state,character);
  const accent=style.accent||'var(--tone-'+tone+')';
  const span=BENTO_SPANS.includes(style.span)?style.span:defaultTileSpan(id,module);
  const variant=style.variant||'default';
  const height=style.height||'auto';
  const idx=ids.indexOf(id);
  const step=(direction,label,symbol)=>'<button type="button" class="sheet-tile-button" data-sheet-step="'+esc(id)+'" data-direction="'+direction+'" aria-label="'+label+' '+esc(title)+'" '+(idx+direction<0||idx+direction>=ids.length?'disabled':'')+'>'+symbol+'</button>';
  const header=editing
   ?'<header class="sheet-tile-header">'+
     '<button type="button" class="sheet-drag-handle" data-sheet-drag="'+esc(id)+'" aria-label="Mover '+esc(title)+'" title="Arraste para reposicionar">⠿</button>'+
     '<h2>'+esc(title)+'</h2>'+
     '<span class="sheet-span-pill" data-sheet-span-badge="'+esc(id)+'">'+esc(spanLabels[span]||span+'/12')+'</span>'+
     step(-1,'Mover para antes','↑')+step(1,'Mover para depois','↓')+
     '<button type="button" class="sheet-tile-button" data-sheet-config="'+esc(id)+'" aria-label="Opções de '+esc(title)+'" aria-expanded="false">⋯</button>'+
    '</header>'
   :variant==='minimal'
    ?'<div class="sheet-tile-minimal-bar"><button type="button" class="sheet-tile-button" data-sheet-fold="'+esc(id)+'" aria-expanded="'+!style.collapsed+'" aria-label="Recolher ou expandir '+esc(title)+'">'+(style.collapsed?'＋ '+esc(title):'−')+'</button></div>'
    :'<header class="sheet-tile-header"><h2>'+esc(title)+'</h2><button type="button" class="sheet-tile-button" data-sheet-fold="'+esc(id)+'" aria-expanded="'+!style.collapsed+'" aria-label="Recolher ou expandir '+esc(title)+'">'+(style.collapsed?'＋':'−')+'</button></header>';

  const optionsPanel=editing
   ?'<div class="sheet-block-options" data-sheet-block-options hidden>'+
     '<div class="mosaic-span-pills" role="group" aria-label="Largura de '+esc(title)+'">'+
      BENTO_SPANS.map(n=>'<button type="button" class="btn small '+(span===n?'primary':'ghost')+'" data-mosaic-span-btn="'+esc(id)+'" data-span-value="'+n+'">'+esc(spanLabels[n])+'</button>').join('')+
     '</div>'+
     '<div class="mosaic-block-grid">'+
      '<label>Título<input data-mosaic-title="'+esc(id)+'" value="'+esc(style.title||'')+'" maxlength="80" placeholder="'+esc(module.title)+'"></label>'+
      '<label>Largura<select data-mosaic-span="'+esc(id)+'">'+BENTO_SPANS.map(n=>'<option value="'+n+'" '+(span===n?'selected':'')+'>'+esc(spanLabels[n])+' ('+n+'/12)</option>').join('')+'</select></label>'+
      '<label>Estilo do card<select data-mosaic-variant="'+esc(id)+'">'+Object.entries(variantLabels).map(([v,text])=>'<option value="'+v+'" '+(variant===v?'selected':'')+'>'+esc(text)+'</option>').join('')+'</select></label>'+
      '<label>Altura<select data-mosaic-height="'+esc(id)+'">'+Object.entries(heightLabels).map(([h,text])=>'<option value="'+h+'" '+(height===h?'selected':'')+'>'+esc(text)+'</option>').join('')+'</select></label>'+
     '</div>'+
     '<div class="mosaic-block-color-row">'+
      '<label>Cor do bloco<input type="color" data-mosaic-block-accent="'+esc(id)+'" value="'+esc(style.accent||o.tones?.[tone]||o.accent)+'"></label>'+
      '<button type="button" class="btn small ghost" data-mosaic-block-inherit="'+esc(id)+'">Cor da seção</button>'+
     '</div>'+
     '<div class="actions">'+
      '<button type="button" class="btn small ghost" data-sheet-fold="'+esc(id)+'">'+(style.collapsed?'Expandir':'Recolher')+'</button>'+
      '<button type="button" class="btn small ghost danger" data-sheet-hide="'+esc(id)+'">Remover do mosaico</button>'+
     '</div>'+
    '</div>'
   :'';

  const resizeHandle=editing
   ?'<button type="button" class="sheet-resize-handle" data-sheet-span-resize="'+esc(id)+'" aria-label="Redimensionar largura de '+esc(title)+'" title="Arraste para redimensionar (ou use ← →)"></button>'
   :'';

  return '<section class="sheet-node-leaf" data-sheet-leaf="'+esc(id)+'" data-span="'+span+'" data-variant="'+esc(variant)+'" data-height="'+esc(height)+'" data-sheet-tone="'+esc(tone)+'" aria-label="'+esc(title)+'" style="--section-accent:'+accent+';grid-column:span '+span+'">'+
   header+optionsPanel+
   '<div class="sheet-tile-content" '+(style.collapsed?'hidden':'')+'>'+renderModule(id)+'</div>'+
   resizeHandle+
  '</section>';
 }

 const body=ids.length
  ?ids.map(leaf).join('')
  :'<div class="mosaic-empty"><p>Nenhum widget ativo no mosaico.</p><p class="muted">Abra <strong>+ Widgets</strong> na barra superior ou escolha um dos presets prontos para começar.</p></div>';

 return '<div class="sheet-mosaic layout-bento layout-grid '+(editing?'is-arranging':'')+'" data-sheet-mosaic data-columns="'+BENTO_COLUMNS+'" data-font="'+esc(o.font)+'" data-density="'+esc(o.density)+'" data-background="'+esc(o.background)+'" data-portrait-shape="'+esc(o.portrait)+'" style="'+Object.entries(sheetThemeVariables(o)).map(([key,value])=>key+':'+value).join(';')+';--mosaic-gap:'+o.gap+'px;--mosaic-radius:'+o.radius+'px;--mosaic-columns:'+BENTO_COLUMNS+'">'+
  '<div class="sheet-mosaic-grid">'+body+'</div>'+
 '</div>'+
 (editing?'<div class="mosaic-mobile-actions"><button type="button" class="btn small" data-act="sheetLayoutUndo">Desfazer</button><button type="button" class="btn small" data-act="sheetLayoutDiscard">Cancelar</button><button type="button" class="btn primary small" data-act="sheetLayoutSave">Salvar</button></div>':'');
}

export function renderSheetLayoutEditor(state,character,appearance,canUndo,canRedo=false){
 const catalog=sheetModules(state,character);
 const o=appearance.options;
 const selected=new Set(tileIds(appearance.tree));
 const select=(key,label,values)=>'<label>'+label+'<select data-mosaic-option="'+key+'">'+Object.entries(values).map(([id,text])=>'<option value="'+id+'" '+(String(o[key])===id?'selected':'')+'>'+esc(text)+'</option>').join('')+'</select></label>';
 const input=(key,label,type,min,max,step)=>'<label>'+label+'<input type="'+type+'" data-mosaic-option="'+key+'" value="'+esc(o[key])+'" '+(min!==undefined?'min="'+min+'" max="'+max+'" step="'+step+'"':'')+'></label>';

 const grouped=['composite','action','extra','individual'].map(cat=>{
  const items=catalog.filter(m=>m.category===cat);
  if(!items.length)return '';
  return '<section class="mosaic-lib-group"><h4>'+esc(categoryLabels[cat])+'</h4><div class="mosaic-lib-list">'+
   items.map(module=>{
    const active=selected.has(module.id);
    return '<label class="mosaic-lib-item'+(active?' is-active':'')+'" data-mosaic-library-item="'+esc(module.title.toLocaleLowerCase('pt-BR'))+'">'+
     '<input type="checkbox" data-mosaic-visible="'+esc(module.id)+'" '+(active?'checked':'')+'>'+
     '<span>'+esc(module.title)+'</span>'+
     (active?'<small class="mosaic-lib-badge">Na ficha</small>':'<small class="mosaic-lib-add">+ Adicionar</small>')+
    '</label>';
   }).join('')+
  '</div></section>';
 }).join('');

 const presetCards=Object.values(bentoPresets).map(preset=>
  '<button type="button" class="mosaic-preset-card'+(o.preset===preset.id?' is-active':'')+'" data-mosaic-preset="'+esc(preset.id)+'">'+
   '<strong>'+esc(preset.label)+'</strong>'+
   '<span>'+esc(preset.description)+'</span>'+
  '</button>'
 ).join('');

 return '<div class="mosaic-edit-bar" data-sheet-layout-editor>'+
  '<div class="mosaic-edit-bar-info">'+
   '<strong>Personalizando mosaico</strong>'+
   '<p class="mosaic-status" data-sheet-layout-status role="status" aria-live="polite">Arraste pela alça ⠿ para mover ou pela borda direita para redimensionar.</p>'+
  '</div>'+
  '<div class="mosaic-edit-bar-actions">'+
   '<button type="button" class="btn small" data-mosaic-drawer-toggle="widgets" aria-expanded="false">+ Widgets ('+selected.size+')</button>'+
   '<button type="button" class="btn small" data-mosaic-drawer-toggle="style" aria-expanded="false">Presets & Visual</button>'+
   '<button type="button" class="btn small ghost" data-act="sheetLayoutUndo" '+(canUndo?'':'disabled')+' title="Desfazer">↶ Desfazer</button>'+
   '<button type="button" class="btn small ghost" data-act="sheetLayoutRedo" '+(canRedo?'':'disabled')+' title="Refazer">↷ Refazer</button>'+
   '<button type="button" class="btn small ghost" data-act="sheetLayoutDiscard">Cancelar</button>'+
   '<button type="button" class="btn primary small" data-act="sheetLayoutSave">Salvar mosaico</button>'+
  '</div>'+
 '</div>'+
 '<aside class="mosaic-drawer" data-mosaic-drawer hidden aria-label="Editor do mosaico">'+
  '<div class="mosaic-drawer-head">'+
   '<div class="mosaic-drawer-tabs" role="tablist">'+
    '<button type="button" class="mosaic-drawer-tab" data-mosaic-drawer-tab="widgets" role="tab" aria-selected="true">Widgets</button>'+
    '<button type="button" class="mosaic-drawer-tab" data-mosaic-drawer-tab="style" role="tab" aria-selected="false">Presets & Visual</button>'+
   '</div>'+
   '<button type="button" class="btn small ghost" data-mosaic-drawer-close aria-label="Fechar painel">×</button>'+
  '</div>'+
  '<div class="mosaic-drawer-pane" data-mosaic-pane="widgets">'+
   '<label class="mosaic-library-search"><input type="search" data-mosaic-module-search placeholder="Buscar widget ou campo..."></label>'+
   '<div class="mosaic-module-library">'+grouped+'</div>'+
   '<p class="muted">Remover um widget do mosaico não apaga nenhum dado da ficha.</p>'+
  '</div>'+
  '<div class="mosaic-drawer-pane" data-mosaic-pane="style" hidden>'+
   '<section class="mosaic-style-section"><h4>Presets de 1 clique</h4><div class="mosaic-preset-grid">'+presetCards+'</div></section>'+
   '<section class="mosaic-style-section"><h4>Destaque e aparência</h4>'+
    '<div class="sheet-accent-swatches">'+['#c4b5fd','#7dd3fc','#6ee7b7','#fbbf24','#f9a8d4','#fda4af','#fdba74','#a5b4fc'].map(color=>'<button type="button" data-mosaic-accent="'+color+'" style="background:'+color+'" aria-label="Usar destaque '+color+'" title="'+color+'"></button>').join('')+'</div>'+
    '<div class="mosaic-options">'+
     input('accent','Cor de destaque','color')+
     select('background','Fundo',{illustration:'Ilustração da Forja',plain:'Liso',parchment:'Pergaminho',midnight:'Meia-noite'})+
     select('font','Tipografia',{system:'Padrão',serif:'Serifada',mono:'Monoespaçada'})+
     select('portrait','Retrato',{rounded:'Arredondado',circle:'Circular',square:'Quadrado'})+
     select('density','Densidade',{comfortable:'Confortável',compact:'Compacta'})+
     input('gap','Espaço (px)','number',4,24,1)+
     input('radius','Cantos (px)','number',0,24,1)+
    '</div>'+
   '</section>'+
   '<section class="mosaic-style-section"><h4>Cores por seção</h4>'+
    '<div class="mosaic-options">'+Object.entries(toneNames).map(([key,name])=>'<label>'+esc(name)+'<input type="color" data-mosaic-tone="'+key+'" value="'+esc(o.tones?.[key]||sheetToneDefaults[key])+'"></label>').join('')+'</div>'+
   '</section>'+
  '</div>'+
 '</aside>';
}

export function createSheetMosaic({render,report,document:doc=globalThis.document,packingFactory=createSheetPacking}){
 let context='',state,character,draft=null,expectedVersion=0,history=[],future=[],root,events,gesture,drawerTab='',libraryScroll=0,configuredTile='',moduleQuery='',packer,ghost,dragFrame;

 function sync(nextState,nextCharacter,key){
  if(context!==key){draft=null;history=[];future=[];drawerTab='';libraryScroll=0;configuredTile='';moduleQuery='';context=key;}
  state=nextState;character=nextCharacter;
  if(draft)draft=sheetAppearance(state,{...character,appearance:draft});
 }

 function update(change,rerender=true){
  if(!draft)return;
  try{
   const next=structuredClone(draft);
   change(next);
   const validated=validateSheetAppearance(next,state,character);
   history.push(structuredClone(draft));
   history=history.slice(-30);
   future=[];
   draft=validated;
   if(rerender)render();
   else{patchAppearance();changeStatus('Alterações no rascunho · clique em Salvar mosaico quando terminar.');}
  }catch(error){report(error.message);}
 }

 function syncHistoryButtons(){
  if(!root)return;
  for(const btn of root.querySelectorAll('[data-act="sheetLayoutUndo"]'))btn.disabled=!history.length;
  for(const btn of root.querySelectorAll('[data-act="sheetLayoutRedo"]'))btn.disabled=!future.length;
 }

 function patchAppearance(){
  const canvas=root?.querySelector('[data-sheet-mosaic]');if(!canvas||!draft)return;const o=draft.options;
  Object.assign(canvas.dataset,{font:o.font,density:o.density,background:o.background,portraitShape:o.portrait,columns:String(BENTO_COLUMNS)});
  for(const [key,value] of Object.entries({...sheetThemeVariables(o),'--mosaic-gap':o.gap+'px','--mosaic-radius':o.radius+'px','--mosaic-columns':String(BENTO_COLUMNS)}))canvas.style.setProperty(key,value);
  const catalog=new Map(sheetModules(state,character).map(module=>[module.id,module]));
  for(const leaf of root.querySelectorAll('[data-sheet-leaf]')){
   const id=leaf.dataset.sheetLeaf,style=draft.tiles[id]||{},module=catalog.get(id);if(!module)continue;
   const title=style.title||module.title;
   const span=BENTO_SPANS.includes(style.span)?style.span:defaultTileSpan(id,module);
   const variant=style.variant||'default';
   const height=style.height||'auto';
   leaf.style.setProperty('--section-accent',style.accent||'var(--tone-'+sheetModuleTone(id,state,character)+')');
   const h2=leaf.querySelector('h2');if(h2)h2.textContent=title;
   leaf.setAttribute('aria-label',title);
   leaf.dataset.span=String(span);
   leaf.dataset.variant=variant;
   leaf.dataset.height=height;
   leaf.style.gridColumn='span '+span;
   const badge=leaf.querySelector('[data-sheet-span-badge]');if(badge)badge.textContent=spanLabels[span]||span+'/12';
   for(const btn of leaf.querySelectorAll('[data-mosaic-span-btn]')){
    const active=Number(btn.dataset.spanValue)===span;
    btn.classList.toggle('primary',active);
    btn.classList.toggle('ghost',!active);
   }
   const selectEl=leaf.querySelector('[data-mosaic-span]');if(selectEl)selectEl.value=String(span);
  }
  const picker=root.querySelector('[data-mosaic-option="accent"]');if(picker&&doc.activeElement!==picker)picker.value=o.accent;
  syncHistoryButtons();
  packer?.refresh();
 }

 function syncDrawer(){
  if(!root)return;
  const drawer=root.querySelector('[data-mosaic-drawer]');
  if(drawer)drawer.hidden=!drawerTab;
  for(const btn of root.querySelectorAll('[data-mosaic-drawer-toggle]')){
   const active=btn.dataset.mosaicDrawerToggle===drawerTab;
   btn.setAttribute('aria-expanded',String(active));
   btn.classList.toggle('primary',active);
  }
  for(const tab of root.querySelectorAll('[data-mosaic-drawer-tab]')){
   tab.setAttribute('aria-selected',String(tab.dataset.mosaicDrawerTab===drawerTab));
  }
  for(const pane of root.querySelectorAll('[data-mosaic-pane]')){
   pane.hidden=pane.dataset.mosaicPane!==drawerTab;
  }
 }

 function filterLibrary(){
  if(!root)return;
  const normalize=value=>String(value).normalize('NFD').replace(/\p{Diacritic}/gu,'').toLocaleLowerCase('pt-BR'),query=normalize(moduleQuery);
  for(const item of root.querySelectorAll('[data-mosaic-library-item]'))item.hidden=!normalize(item.dataset.mosaicLibraryItem).includes(query);
 }
 function rememberUI(){
  if(!root||!draft)return;
  const library=root.querySelector('.mosaic-module-library');if(library)libraryScroll=library.scrollTop||0;
  const search=root.querySelector('[data-mosaic-module-search]');if(typeof search?.value==='string')moduleQuery=search.value;
 }
 function cleanup(){
  if(!root)return;
  for(const target of root.querySelectorAll('[data-drop-edge]'))delete target.dataset.dropEdge;
  for(const target of root.querySelectorAll('.is-dragging'))target.classList.remove('is-dragging');
  for(const target of root.querySelectorAll('.is-resizing'))target.classList.remove('is-resizing');
 }
 function stopDragFrame(){if(dragFrame!==undefined)globalThis.cancelAnimationFrame?.(dragFrame);dragFrame=undefined;}
 function removeGhost(){ghost?.remove();ghost=null;}
 function cancel(){
  stopDragFrame();
  if(gesture?.live||gesture?.kind==='span-resize')packer?.cancel();
  removeGhost();
  cleanup();
  gesture=null;
 }
 function changeStatus(message){const target=root?.querySelector('[data-sheet-layout-status]');if(target)target.textContent=message;}

 function pointerDown(event){
  if(!draft||event.button!==0||gesture)return;
  const resizeHandle=event.target.closest('[data-sheet-span-resize]');
  if(resizeHandle){
   event.preventDefault();
   resizeHandle.setPointerCapture?.(event.pointerId);
   const id=resizeHandle.dataset.sheetSpanResize;
   const leaf=resizeHandle.closest('[data-sheet-leaf]');
   const grid=root.querySelector('.sheet-mosaic-grid');
   const gridRect=grid?.getBoundingClientRect?.()||{left:0,width:1200};
   const leafRect=leaf?.getBoundingClientRect?.()||{left:0,width:400};
   const initialSpan=Number(leaf?.dataset?.span)||defaultTileSpan(id);
   leaf?.classList.add('is-resizing');
   gesture={kind:'span-resize',pointer:event.pointerId,id,leaf,gridRect,leafRect,initialSpan,span:initialSpan};
   return;
  }
  const handle=event.target.closest('[data-sheet-drag]');
  if(handle){
   event.preventDefault();
   handle.setPointerCapture?.(event.pointerId);
   gesture={kind:'move',pointer:event.pointerId,id:handle.dataset.sheetDrag,x:event.clientX,y:event.clientY,handle};
  }
 }

 function livePreview(autoScroll=true){
  dragFrame=undefined;const g=gesture;if(!g?.live)return;
  if(ghost){ghost.style.left=Math.min(g.lastX+14,(globalThis.innerWidth||1200)-210)+'px';ghost.style.top=(g.lastY+14)+'px';}
  g.previewOrder=packer.preview(g.id,g.lastX,g.lastY);g.valid=Boolean(g.previewOrder);
  if(g.valid)changeStatus('Prévia de encaixe · solte para confirmar. Escape cancela.');
  if(autoScroll){
   const win=doc.defaultView||globalThis.window,height=win?.innerHeight||globalThis.innerHeight||900,step=g.lastY<60?-14:g.lastY>height-60?14:0;
   if(step&&win?.scrollBy&&globalThis.requestAnimationFrame){const before=win.scrollY;win.scrollBy({top:step,left:0,behavior:'instant'});if(win.scrollY!==before)dragFrame=globalThis.requestAnimationFrame(()=>livePreview());}
  }
 }

 function pointerMove(event){
  if(!gesture||gesture.pointer!==event.pointerId)return;
  if(gesture.kind==='span-resize'){
   const g=gesture,gridWidth=Math.max(120,g.gridRect.width||1200);
   const rawCols=((event.clientX-g.leafRect.left)/gridWidth)*BENTO_COLUMNS;
   const snapped=snapBentoSpan(rawCols);
   if(snapped!==g.span){
    g.span=snapped;
    const badge=g.leaf?.querySelector?.('[data-sheet-span-badge]');
    if(badge)badge.textContent=spanLabels[snapped]||snapped+'/12';
    packer?.previewSpan?.(g.id,snapped);
    changeStatus('Largura: '+(spanLabels[snapped]||snapped+'/12')+' ('+snapped+' de 12 colunas) · solte para aplicar.');
   }
   return;
  }
  if(!gesture.live&&Math.hypot(event.clientX-gesture.x,event.clientY-gesture.y)<6)return;
  if(packer){
   if(!gesture.live){
    gesture.live=true;packer.begin();
    gesture.handle.closest('[data-sheet-leaf]')?.classList.add('is-dragging');
    if(doc.createElement&&doc.body?.appendChild){
     ghost=doc.createElement('div');ghost.className='sheet-drag-ghost';ghost.setAttribute('aria-hidden','true');
     ghost.textContent=draft.tiles[gesture.id]?.title||sheetModules(state,character).find(m=>m.id===gesture.id)?.title||'Widget';
     doc.body.appendChild(ghost);
    }
   }
   gesture.lastX=event.clientX;gesture.lastY=event.clientY;
   if(dragFrame===undefined){if(globalThis.requestAnimationFrame)dragFrame=globalThis.requestAnimationFrame(()=>livePreview());else livePreview();}
   return;
  }
  cleanup();gesture.handle.closest('[data-sheet-leaf]')?.classList.add('is-dragging');
  const target=doc.elementFromPoint(event.clientX,event.clientY)?.closest('[data-sheet-leaf]');
  gesture.target=null;
  if(!target||!root.contains(target)||target.dataset.sheetLeaf===gesture.id)return;
  const rect=target.getBoundingClientRect(),edge=event.clientY<rect.top+rect.height/2?'before':'after';
  target.dataset.dropEdge=edge;gesture.target=target.dataset.sheetLeaf;gesture.edge=edge;
  changeStatus('Soltar: '+directions[edge]+' · '+(draft.tiles[gesture.target]?.title||sheetModules(state,character).find(m=>m.id===gesture.target)?.title));
 }

 function pointerUp(event){
  if(!gesture||gesture.pointer!==event.pointerId)return;
  if(gesture.kind==='span-resize'){
   const g=gesture;cleanup();gesture=null;
   if(g.span!==g.initialSpan){
    packer?.finish?.();
    update(next=>{next.tiles[g.id]={...next.tiles[g.id],span:g.span};next.options.preset='custom';},false);
   }else{
    packer?.cancel?.();
   }
   return;
  }
  if(gesture.live){
   if(Number.isFinite(event.clientX)){gesture.lastX=event.clientX;gesture.lastY=event.clientY;}
   stopDragFrame();livePreview(false);
   const g=gesture,order=g.valid?packer.finish():null;
   if(!order)packer.cancel();
   cleanup();removeGhost();gesture=null;
   if(order&&order.join('\0')!==tileIds(draft.tree).join('\0')){
    update(next=>{next.tree=treeFromOrder(order);next.options.preset='custom';});
   }
   return;
  }
  const g=gesture;cleanup();gesture=null;
  if(g.target)update(next=>{next.tree=reorderTile(next.tree,g.id,g.target,g.edge);next.options.preset='custom';});
 }

 function restoreBlockOptions(){
  if(!root)return;
  for(const leaf of root.querySelectorAll('[data-sheet-leaf]')){
   const panel=leaf.querySelector('[data-sheet-block-options]'),button=leaf.querySelector('[data-sheet-config]');
   if(panel)panel.hidden=leaf.dataset.sheetLeaf!==configuredTile;
   if(button)button.setAttribute('aria-expanded',String(leaf.dataset.sheetLeaf===configuredTile));
  }
 }

 function mount(nextRoot){
  events?.abort();cancel();packer?.dispose();packer=null;root=nextRoot;if(!root)return;
  syncDrawer();
  const library=root.querySelector('.mosaic-module-library');if(library)library.scrollTop=libraryScroll;
  const search=root.querySelector('[data-mosaic-module-search]');if(search)search.value=moduleQuery;
  filterLibrary();restoreBlockOptions();syncHistoryButtons();
  if(root.querySelector('[data-sheet-mosaic]')?.classList?.contains?.('layout-grid')){
   packer=packingFactory(root.querySelector('.sheet-mosaic-grid'),{settings:()=>draft?.options||sheetAppearance(state,character).options});
  }
  events=new AbortController();const options={signal:events.signal};
  root.addEventListener('pointerdown',pointerDown,options);
  root.addEventListener('pointermove',pointerMove,options);
  root.addEventListener('pointerup',pointerUp,options);
  root.addEventListener('pointercancel',cancel,options);

  root.addEventListener('click',event=>{
   const toggleDrawer=event.target.closest('[data-mosaic-drawer-toggle]');
   if(toggleDrawer&&draft){drawerTab=drawerTab===toggleDrawer.dataset.mosaicDrawerToggle?'':toggleDrawer.dataset.mosaicDrawerToggle;syncDrawer();return;}
   const tabBtn=event.target.closest('[data-mosaic-drawer-tab]');
   if(tabBtn&&draft){drawerTab=tabBtn.dataset.mosaicDrawerTab;syncDrawer();return;}
   if(event.target.closest('[data-mosaic-drawer-close]')&&draft){drawerTab='';syncDrawer();return;}

   const presetBtn=event.target.closest('[data-mosaic-preset]');
   if(presetBtn&&draft){
    const presetId=presetBtn.dataset.mosaicPreset;
    update(next=>{
     const built=sheetBentoPreset(state,character,presetId);
     next.tree=built.tree;next.hidden=[];next.tiles=built.tiles;next.options.preset=built.preset;
    });
    return;
   }

   const spanBtn=event.target.closest('[data-mosaic-span-btn]');
   if(spanBtn&&draft){
    const id=spanBtn.dataset.mosaicSpanBtn,span=Number(spanBtn.dataset.spanValue);
    update(next=>{next.tiles[id]={...next.tiles[id],span};next.options.preset='custom';},false);
    return;
   }

   const swatch=event.target.closest('[data-mosaic-accent]');
   if(swatch&&draft)update(next=>{next.options.accent=swatch.dataset.mosaicAccent;},false);
   const inherit=event.target.closest('[data-mosaic-block-inherit]');
   if(inherit&&draft)update(next=>{const id=inherit.dataset.mosaicBlockInherit;if(next.tiles[id])delete next.tiles[id].accent;},false);
   const config=event.target.closest('[data-sheet-config]');
   if(config&&draft){configuredTile=configuredTile===config.dataset.sheetConfig?'':config.dataset.sheetConfig;restoreBlockOptions();packer?.refresh();}
   const step=event.target.closest('[data-sheet-step]');
   if(step&&draft){
    const ids=tileIds(draft.tree),id=step.dataset.sheetStep,direction=Number(step.dataset.direction),target=ids[ids.indexOf(id)+direction];
    if(target)update(next=>{next.tree=reorderTile(next.tree,id,target,direction<0?'before':'after');next.options.preset='custom';});
   }
   const fold=event.target.closest('[data-sheet-fold]');
   if(fold){
    const id=fold.dataset.sheetFold;
    if(draft)update(next=>{next.tiles[id]={...next.tiles[id],collapsed:!next.tiles[id]?.collapsed};});
    else{
     const leaf=fold.closest('[data-sheet-leaf]'),body=leaf?.querySelector('.sheet-tile-content');
     if(body){body.hidden=!body.hidden;fold.setAttribute('aria-expanded',String(!body.hidden));fold.textContent=body.hidden?'＋':'−';packer?.refresh();}
    }
   }
   const hide=event.target.closest('[data-sheet-hide]');
   if(hide&&draft)update(next=>{const id=hide.dataset.sheetHide;next.tree=removeTile(next.tree,id);next.hidden=[...new Set([...next.hidden,id])];next.options.preset='custom';});
  },options);

  root.addEventListener('input',event=>{
   if(event.target.matches('[data-mosaic-module-search]')){moduleQuery=event.target.value;filterLibrary();}
  },options);

  root.addEventListener('change',event=>{
   if(!draft)return;const node=event.target;
   if(node.matches('[data-mosaic-option]'))update(next=>{next.options[node.dataset.mosaicOption]=['gap','radius','height'].includes(node.dataset.mosaicOption)?Number(node.value):node.value;},false);
   if(node.matches('[data-mosaic-tone]'))update(next=>{next.options.tones={...next.options.tones,[node.dataset.mosaicTone]:node.value};},false);
   if(node.matches('[data-mosaic-block-accent]'))update(next=>{const id=node.dataset.mosaicBlockAccent;next.tiles[id]={...next.tiles[id],accent:node.value};},false);
   if(node.matches('[data-mosaic-span]'))update(next=>{next.tiles[node.dataset.mosaicSpan]={...next.tiles[node.dataset.mosaicSpan],span:Number(node.value)};next.options.preset='custom';},false);
   if(node.matches('[data-mosaic-variant]'))update(next=>{next.tiles[node.dataset.mosaicVariant]={...next.tiles[node.dataset.mosaicVariant],variant:node.value};next.options.preset='custom';},false);
   if(node.matches('[data-mosaic-height]'))update(next=>{next.tiles[node.dataset.mosaicHeight]={...next.tiles[node.dataset.mosaicHeight],height:node.value};next.options.preset='custom';},false);
   if(node.matches('[data-mosaic-title]'))update(next=>{next.tiles[node.dataset.mosaicTitle]={...next.tiles[node.dataset.mosaicTitle],title:node.value};},false);
   if(node.matches('[data-mosaic-visible]'))update(next=>{
    const id=node.dataset.mosaicVisible;
    if(node.checked){
     next.hidden=next.hidden.filter(hidden=>hidden!==id);
     const ids=tileIds(next.tree);
     if(!ids.includes(id)){
      next.tree=treeFromOrder([...ids,id]);
      const mod=sheetModules(state,character).find(m=>m.id===id);
      if(!next.tiles[id]?.span)next.tiles[id]={...next.tiles[id],span:defaultTileSpan(id,mod)};
     }
    }else{
     next.tree=removeTile(next.tree,id);
     next.hidden=[...new Set([...next.hidden,id])];
    }
    next.options.preset='custom';
   });
  },options);

  root.addEventListener('keydown',event=>{
   if(event.key==='Escape'){
    if(gesture){event.preventDefault();cancel();return;}
    if(drawerTab){event.preventDefault();drawerTab='';syncDrawer();return;}
   }
   const handle=event.target.closest('[data-sheet-span-resize]');
   if(!handle||!draft)return;
   const id=handle.dataset.sheetSpanResize;
   const currentSpan=BENTO_SPANS.includes(draft.tiles[id]?.span)?draft.tiles[id].span:defaultTileSpan(id);
   const idx=BENTO_SPANS.indexOf(currentSpan);
   let nextSpan=null;
   if(event.key==='ArrowLeft')nextSpan=BENTO_SPANS[Math.max(0,idx-1)];
   else if(event.key==='ArrowRight')nextSpan=BENTO_SPANS[Math.min(BENTO_SPANS.length-1,idx+1)];
   else if(event.key==='Home')nextSpan=BENTO_SPANS[0];
   else if(event.key==='End')nextSpan=BENTO_SPANS[BENTO_SPANS.length-1];
   if(nextSpan!==null&&nextSpan!==currentSpan){
    event.preventDefault();
    update(next=>{next.tiles[id]={...next.tiles[id],span:nextSpan};next.options.preset='custom';},false);
   }
  },options);
 }

 return {
  sync,mount,
  begin(){draft=sheetAppearance(state,character);expectedVersion=character.appearance?.version||0;history=[];future=[];drawerTab='';render();},
  undo(){if(history.length){future.push(structuredClone(draft));draft=sheetAppearance(state,{...character,appearance:history.pop()});render();}},
  redo(){if(future.length){history.push(structuredClone(draft));draft=sheetAppearance(state,{...character,appearance:future.pop()});render();}},
  discard(){draft=null;history=[];future=[];drawerTab='';render();},
  payload(){return {id:character.id,expectedVersion,appearance:structuredClone(draft)};},
  finish(){draft=null;history=[];future=[];drawerTab='';},
  get editing(){return Boolean(draft);},
  get appearance(){return draft||sheetAppearance(state,character);},
  get canUndo(){return history.length>0;},
  get canRedo(){return future.length>0;},
  isInteracting:()=>Boolean(gesture),
  dispose(){rememberUI();events?.abort();cancel();packer?.dispose();packer=null;root=null;}
 };
}
