import {sheetFields,characterColorHex,characterModuleConfig} from './model.mjs';
const fail=message=>{throw Object.assign(new Error(message),{status:400});};
const clamp=n=>Math.max(.2,Math.min(.8,n));

export const BENTO_COLUMNS=12;
export const BENTO_SPANS=[3,4,6,8,9,12];
export const BENTO_VARIANTS=['default','kpi','minimal','accent'];
export const BENTO_HEIGHTS=['auto','sm','md','lg'];
export const bentoPresets={
 tactical:{id:'tactical',label:'Tático / Combate',description:'Cartão, recursos e rolagens no topo; atributos e perícias em destaque.'},
 narrative:{id:'narrative',label:'Narrativo / Investigação',description:'Notas rápidas, perícias e história amplas para investigação e interpretação.'},
 caster:{id:'caster',label:'Conjurador / Habilidades',description:'Recursos e habilidades com espaço generoso para magias e poderes.'},
 compact:{id:'compact',label:'Compacto · 2 colunas',description:'Equilíbrio limpo em dois blocos por linha, ótimo para telas menores.'}
};

export const sheetToneDefaults={attributes:'#7dd3fc',resources:'#6ee7b7',skills:'#a5b4fc',abilities:'#fbbf24',dice:'#c4b5fd',story:'#f9a8d4'};

export function sheetResourceStyle(character,field){
 const options=character.appearance?.options,style=options?.resources?.[field.id];
 return {color:style?.color||options?.tones?.resources||sheetToneDefaults.resources,critical:style?.critical??true,criticalAt:style?.criticalAt??25};
}
export function sheetFieldTone(field){
 const group=String(field.group||'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
 return field.type==='counter'||field.type==='track'||/recursos|vitalidade/.test(group)?'resources':/identifica|informa/.test(group)?'identity':field.type==='number'?'attributes':field.type==='long'?'story':'identity';
}
export function sheetModuleTone(id,state,character){
 if(id.startsWith('field:')){const field=sheetFields(state,character).find(field=>field.id===id.slice(6));return field?sheetFieldTone(field):'identity';}
 if(id==='group:attributes')return 'attributes';
 if(id==='group:resources'||id==='stress'||id==='masteries')return 'resources';
 if(id.startsWith('section:')){
  const name=id.slice(8),fields=sheetFields(state,character).filter(f=>(f.group||'Geral').trim()===name);
  return fields.length?sheetFieldTone(fields[0]):'story';
 }
 return ({hero:'identity',identity:'identity',portrait:'identity',companions:'identity',skills:'skills',abilities:'abilities',inventory:'abilities',dice:'dice',rolls:'dice',notes:'story',history:'story'})[id]||'identity';
}
export function sheetThemeVariables(options){
 return {'--sheet-accent':options.accent,'--sheet-bright':options.accent,'--sheet-deep':'color-mix(in srgb,'+options.accent+' 26%,#21152e)','--sheet-glow':options.accent+'33','--tone-identity':options.accent,...Object.fromEntries(Object.entries({...sheetToneDefaults,...options.tones}).map(([key,value])=>['--tone-'+key,value]))};
}

export function sheetSectionGroups(state,character){
 const seen=new Map();
 for(const field of sheetFields(state,character)){
  const name=String(field.group||'Geral').trim()||'Geral';
  if(!seen.has(name))seen.set(name,[]);
  seen.get(name).push(field);
 }
 return [...seen.entries()].map(([name,fields])=>({name,fields}));
}

export function sheetModules(state,character){
 const fields=sheetFields(state,character);
 const mod=characterModuleConfig(state);
 const hasAttributes=fields.some(f=>f.type==='number');
 const hasResources=fields.some(f=>f.type==='counter'||f.type==='track');
 const sections=sheetSectionGroups(state,character).map(({name,fields:groupFields})=>({
  id:'section:'+name,
  title:name,
  category:'composite',
  defaultSpan:groupFields.some(f=>f.type==='long')?6:6,
  weight:3,
  hasNonCore:groupFields.some(f=>f.type!=='number'&&f.type!=='counter')
 }));
 const modules=[
  {id:'hero',title:'Cartão do personagem',category:'composite',defaultSpan:4,weight:3},
  ...(hasAttributes?[{id:'group:attributes',title:'Atributos',category:'composite',defaultSpan:6,weight:3}]:[]),
  ...(hasResources?[{id:'group:resources',title:'Recursos vitais',category:'composite',defaultSpan:4,weight:3}]:[]),
  ...sections,
  ...(mod.skills.enabled||(character.skills||[]).length?[{id:'skills',title:mod.skills.label,category:'action',defaultSpan:6,weight:5}]:[]),
  ...(mod.abilities.enabled||(character.abilities||[]).length?[{id:'abilities',title:mod.abilities.label,category:'action',defaultSpan:6,weight:4}]:[]),
  ...(mod.rolls.enabled||(character.rollButtons||[]).length?[{id:'rolls',title:mod.rolls.label,category:'action',defaultSpan:4,weight:3}]:[]),
  ...(mod.dice.enabled?[{id:'dice',title:mod.dice.label,category:'action',defaultSpan:4,weight:4}]:[]),
  ...((character.masteries||[]).length?[{id:'masteries',title:'Maestria',category:'action',defaultSpan:4,weight:2}]:[]),
  {id:'history',title:'Últimas rolagens',category:'action',defaultSpan:4,weight:3},
  {id:'inventory',title:'Inventário rápido',category:'extra',defaultSpan:6,weight:3},
  ...(mod.companions.enabled||(character.companions||[]).length?[{id:'companions',title:mod.companions.label,category:'extra',defaultSpan:6,weight:3}]:[]),
  ...(character.bodyStress?.enabled?[{id:'stress',title:'Estresse corporal',category:'extra',defaultSpan:6,weight:4}]:[]),
  {id:'notes',title:'Notas rápidas',category:'extra',defaultSpan:6,weight:3},
  {id:'identity',title:'Identidade',category:'individual',defaultSpan:4,weight:2},
  {id:'portrait',title:'Retrato',category:'individual',defaultSpan:4,weight:3},
  ...fields.map(field=>({
   id:'field:'+field.id,
   title:field.label,
   group:field.group,
   fieldType:field.type,
   category:'individual',
   defaultSpan:field.type==='long'?6:field.type==='counter'||field.type==='track'?4:3,
   weight:field.type==='long'?3:1.5
  }))
 ];
 return modules;
}

export function defaultTileSpan(id,module){
 if(module?.defaultSpan)return module.defaultSpan;
 if(['skills','abilities','group:attributes','inventory','stress','notes'].includes(id))return 6;
 if(id.startsWith('section:'))return 6;
 if(id.startsWith('field:'))return module?.weight>=3?6:3;
 return 4;
}

export function tileIds(tree){return !tree?[]:tree.tile?[tree.tile]:[...tileIds(tree.first),...tileIds(tree.second)];}
function stack(modules,axis='y'){
 if(!modules.length)return null;if(modules.length===1)return modules[0].tree||{tile:modules[0].id};
 const at=Math.ceil(modules.length/2),first=modules.slice(0,at),second=modules.slice(at),weight=list=>list.reduce((n,m)=>n+(m.weight||1),0);
 return {axis,ratio:clamp(weight(first)/weight(modules)),first:stack(first,axis),second:stack(second,axis)};
}
export function treeFromOrder(ids){
 return stack(ids.map(id=>({id,weight:1})),'y');
}
export function sheetLayoutTemplate(modules,kind='balanced'){
 if(!modules.length)return null;
 if(kind==='stack')return stack(modules);
 if(kind==='focus'){
  const first=modules.filter(m=>['hero','identity','portrait'].includes(m.id)),rest=modules.filter(m=>!['hero','identity','portrait'].includes(m.id));
  return first.length&&rest.length?{axis:'x',ratio:.3,first:stack(first),second:stack(rest)}:stack(modules);
 }
 const left=modules.filter(m=>['hero','portrait','identity'].includes(m.id)||m.id.startsWith('field:')&&m.weight<3),middle=modules.filter(m=>['skills','abilities'].includes(m.id)||m.id.startsWith('field:')&&m.weight>=3),right=modules.filter(m=>!left.includes(m)&&!middle.includes(m));
 const leftRows=left.filter(m=>!m.id.startsWith('field:'));
 const fields=left.filter(m=>m.id.startsWith('field:'));
 for(let i=0;i<fields.length;i+=3){const row=fields.slice(i,i+3);leftRows.push({tree:stack(row,'x'),weight:Math.max(...row.map(m=>m.weight))});}
 const columns=[leftRows,middle,right].filter(list=>list.length).map(list=>stack(list));
 return columns.length===1?columns[0]:{axis:'x',ratio:columns.length===2?.5:.34,first:columns[0],second:columns.length===2?columns[1]:{axis:'x',ratio:.55,first:columns[1],second:columns[2]}};
}

export function sheetBentoPreset(state,character,preset='tactical'){
 const modules=sheetModules(state,character),byId=new Map(modules.map(m=>[m.id,m]));
 const extraSections=modules.filter(m=>m.id.startsWith('section:')&&m.hasNonCore).map(m=>m.id);
 const entries=[];
 const add=(id,span,variant='default',height='auto')=>{
  if(!byId.has(id)||entries.some(e=>e.id===id))return;
  entries.push({id,span,variant,height});
 };
 if(preset==='narrative'){
  add('hero',6,'default');
  add('notes',6,'default');
  add('skills',6,'default');
  for(const sec of extraSections)add(sec,6,'default');
  add('group:attributes',4,'default');
  add('group:resources',4,'default');
  add('rolls',4,'default');
  add('abilities',6,'default');
  add('inventory',6,'default');
  add('stress',6,'default');
  add('masteries',4,'default');
  add('dice',4,'default');
 }else if(preset==='caster'){
  add('hero',4,'default');
  add('group:resources',8,'accent');
  add('abilities',8,'default');
  add('rolls',4,'default');
  add('group:attributes',6,'default');
  add('skills',6,'default');
  add('dice',4,'default');
  add('masteries',4,'default');
  for(const sec of extraSections)add(sec,6,'default');
  add('stress',6,'default');
 }else if(preset==='compact'){
  add('hero',6,'default');
  add('group:resources',6,'default');
  add('group:attributes',6,'default');
  add('skills',6,'default');
  add('rolls',6,'default');
  add('abilities',6,'default');
  for(const sec of extraSections)add(sec,6,'default');
  add('inventory',6,'default');
  add('stress',6,'default');
  add('masteries',6,'default');
  add('dice',6,'default');
 }else{
  preset='tactical';
  const hasRes=byId.has('group:resources');
  add('hero',hasRes?4:6,'default');
  add('group:resources',4,'default');
  add('rolls',hasRes?4:6,'default');
  add('group:attributes',6,'default');
  add('skills',6,'default');
  add('abilities',8,'default');
  add('dice',4,'default');
  for(const sec of extraSections)add(sec,6,'default');
  add('stress',6,'default');
  add('masteries',4,'default');
 }
 const tiles=Object.fromEntries(entries.map(({id,span,variant,height})=>[id,{title:'',collapsed:false,span,variant,height}]));
 return {preset,tree:treeFromOrder(entries.map(e=>e.id)),hidden:[],tiles};
}

export function defaultSheetAppearance(state,character){
 const preferredPreset=Object.hasOwn(bentoPresets,state?.sheetStarter?.mosaicPreset)?state.sheetStarter.mosaicPreset:'tactical';
 const built=sheetBentoPreset(state,character,preferredPreset);
 return {
  version:0,
  tree:built.tree,
  hidden:[],
  tiles:built.tiles,
  options:{
   layout:'bento',
   preset:built.preset,
   columns:BENTO_COLUMNS,
   tones:{...sheetToneDefaults},
   resources:{},
   accent:characterColorHex(character.color),
   background:'illustration',
   font:'system',
   density:'comfortable',
   portrait:'rounded',
   gap:12,
   radius:14,
   height:1600
  }
 };
}

function prune(tree,valid,seen=new Set()){
 if(!tree)return null;
 if(tree.tile){if(!valid.has(tree.tile)||seen.has(tree.tile))return null;seen.add(tree.tile);return {tile:tree.tile};}
 const first=prune(tree.first,valid,seen),second=prune(tree.second,valid,seen);
 return !first?second:!second?first:{axis:tree.axis,ratio:tree.ratio,first,second};
}

function migrateLegacySpan(span,id,module){
 if(span===1)return 4;
 if(span===2)return 8;
 if(span===3)return 12;
 if(BENTO_SPANS.includes(span))return span;
 return defaultTileSpan(id,module);
}

export function sheetAppearance(state,character){
 const defaults=defaultSheetAppearance(state,character),saved=character.appearance;
 if(!saved)return defaults;
 const modules=sheetModules(state,character),byId=new Map(modules.map(m=>[m.id,m])),ids=new Set(byId.keys());
 const isLegacy=saved.options?.layout!=='bento';
 const hidden=(saved.hidden||[]).filter(id=>ids.has(id));
 const valid=new Set([...ids].filter(id=>!hidden.includes(id)));
 let tree=prune(saved.tree,valid);
 const present=new Set(tileIds(tree));
 if(isLegacy){
  // Legacy appearances used individual field:* cards; keep them working and include newly added fields.
  const missingFields=modules.filter(m=>m.id.startsWith('field:')&&valid.has(m.id)&&!present.has(m.id));
  if(missingFields.length){
   const ordered=[...tileIds(tree),...missingFields.map(m=>m.id)];
   tree=treeFromOrder(ordered);
  }
 }
 const orderedIds=tileIds(tree);
 const normalizedTree=orderedIds.length?treeFromOrder(orderedIds):null;
 const tiles={};
 for(const [id,style] of Object.entries(saved.tiles||{})){
  if(!ids.has(id)||!style||typeof style!=='object')continue;
  const span=isLegacy?migrateLegacySpan(style.span,id,byId.get(id)):(BENTO_SPANS.includes(style.span)?style.span:undefined);
  tiles[id]={
   ...(style.accent?{accent:style.accent}:{}),
   title:typeof style.title==='string'?style.title:'',
   collapsed:style.collapsed===true,
   ...(span?{span}:{}),
   ...(BENTO_VARIANTS.includes(style.variant)?{variant:style.variant}:{}),
   ...(BENTO_HEIGHTS.includes(style.height)?{height:style.height}:{})
  };
 }
 const counters=new Set(sheetFields(state,character).filter(field=>field.type==='counter').map(field=>field.id));
 const rawOptions=saved.options||{};
 const preset=Object.hasOwn(bentoPresets,rawOptions.preset)||rawOptions.preset==='custom'?rawOptions.preset:isLegacy?'custom':defaults.options.preset;
 return {
  ...defaults,
  ...saved,
  tree:normalizedTree,
  hidden,
  tiles,
  options:{
   ...defaults.options,
   ...rawOptions,
   layout:'bento',
   columns:BENTO_COLUMNS,
   preset,
   resources:Object.fromEntries(Object.entries(rawOptions.resources||{}).filter(([id])=>counters.has(id))),
   tones:{...defaults.options.tones,...rawOptions.tones}
  }
 };
}

export function validateSheetAppearance(value,state,character){
 if(!value||typeof value!=='object')fail('Aparência inválida.');
 const modules=sheetModules(state,character),byId=new Map(modules.map(m=>[m.id,m])),ids=new Set(byId.keys()),seen=new Set();let count=0;
 function node(value,depth=0){
  if(value===null)return null;
  if(!value||typeof value!=='object'||depth>24||++count>255)fail('Mosaico muito complexo. Use até 24 níveis de divisão.');
  if(typeof value.tile==='string'){
   if(!ids.has(value.tile)||seen.has(value.tile))fail('Módulo inválido ou repetido.');seen.add(value.tile);return {tile:value.tile};
  }
  if(!['x','y'].includes(value.axis)||typeof value.ratio!=='number'||!Number.isFinite(value.ratio)||value.ratio<.2||value.ratio>.8)fail('Divisão inválida.');
  const first=node(value.first,depth+1),second=node(value.second,depth+1);if(!first||!second)fail('Uma divisão precisa de dois módulos.');
  return {axis:value.axis,ratio:value.ratio,first,second};
 }
 const tree=node(value.tree),hidden=value.hidden;
 if(!Array.isArray(hidden)||hidden.length>ids.size||new Set(hidden).size!==hidden.length||hidden.some(id=>!ids.has(id)||seen.has(id)))fail('Lista de módulos ocultos inválida.');
 const options=value.options||{},defaults=defaultSheetAppearance(state,character).options;
 const rawLayout=options.layout??defaults.layout;
 if(!['bento','grid','tiling'].includes(rawLayout))fail('Opção visual inválida: layout');
 const isLegacy=rawLayout!=='bento';
 const choice=(key,values)=>{const selected=options[key]??defaults[key];if(!values.includes(selected))fail('Opção visual inválida: '+key);return selected;};
 const number=(key,min,max)=>{const num=options[key]??defaults[key];if(!Number.isInteger(num)||num<min||num>max)fail('Medida inválida: '+key);return num;};
 if(options.columns!==undefined){
  const validCols=isLegacy?[1,2,3]:[BENTO_COLUMNS];
  if(!Number.isInteger(options.columns)||!validCols.includes(options.columns))fail('Medida inválida: columns');
 }
 const accent=options.accent??defaults.accent;if(typeof accent!=='string'||!/^#[\da-f]{6}$/i.test(accent))fail('Cor inválida.');
 const tones=Object.fromEntries(Object.keys(sheetToneDefaults).map(key=>{const color=options.tones?.[key]??sheetToneDefaults[key];if(typeof color!=='string'||!/^#[\da-f]{6}$/i.test(color))fail('Cor de seção inválida.');return [key,color];}));
 const counters=new Set(sheetFields(state,character).filter(field=>field.type==='counter').map(field=>field.id));
 if(options.resources!==undefined&&(!options.resources||typeof options.resources!=='object'||Array.isArray(options.resources)))fail('Estilo de recursos inválido.');
 const resources=Object.fromEntries(Object.entries(options.resources||{}).map(([id,style])=>{
  if(!counters.has(id)||!style||typeof style!=='object'||Array.isArray(style)||typeof style.color!=='string'||!/^#[\da-f]{6}$/i.test(style.color)||typeof style.critical!=='boolean'||!Number.isInteger(style.criticalAt)||style.criticalAt<0||style.criticalAt>100)fail('Cor ou limite crítico de recurso inválido.');
  return [id,{color:style.color.toLowerCase(),critical:style.critical,criticalAt:style.criticalAt}];
 }));
 const entries=Object.entries(value.tiles||{});if(entries.length>ids.size)fail('Muitos módulos.');
 const tiles=Object.fromEntries(entries.map(([id,style])=>{
  if(!ids.has(id)||!style||typeof style!=='object')fail('Estilo de módulo inválido.');
  if(style.title!==undefined&&(typeof style.title!=='string'||style.title.length>80))fail('Título de módulo inválido.');
  if(style.span!==undefined){
   const allowedSpans=isLegacy?[1,2,3]:BENTO_SPANS;
   if(!Number.isInteger(style.span)||!allowedSpans.includes(style.span))fail('Largura de bloco inválida.');
  }
  if(style.variant!==undefined&&!BENTO_VARIANTS.includes(style.variant))fail('Estilo de bloco inválido.');
  if(style.height!==undefined&&!BENTO_HEIGHTS.includes(style.height))fail('Altura de bloco inválida.');
  if(style.accent!==undefined&&style.accent!==''&&(typeof style.accent!=='string'||!/^#[\da-f]{6}$/i.test(style.accent)))fail('Cor de bloco inválida.');
  const span=style.span!==undefined?(isLegacy?migrateLegacySpan(style.span,id,byId.get(id)):style.span):undefined;
  return [id,{
   ...(style.accent?{accent:style.accent}:{}),
   title:(style.title||'').trim(),
   collapsed:style.collapsed===true,
   ...(span?{span}:{}),
   ...(style.variant&&style.variant!=='default'?{variant:style.variant}:{}),
   ...(style.height&&style.height!=='auto'?{height:style.height}:{})
  }];
 }));
 const preset=choice('preset',[...Object.keys(bentoPresets),'custom']);
 const appearance={
  tree,
  hidden:[...hidden],
  tiles,
  options:{
   tones,
   resources,
   layout:'bento',
   preset:isLegacy?'custom':preset,
   columns:BENTO_COLUMNS,
   accent,
   background:choice('background',['illustration','plain','parchment','midnight']),
   font:choice('font',['system','serif','mono']),
   density:choice('density',['comfortable','compact']),
   portrait:choice('portrait',['rounded','circle','square']),
   gap:number('gap',4,24),
   radius:number('radius',0,24),
   height:number('height',600,4000)
  }
 };
 return sheetAppearance(state,{...character,appearance});
}

export function removeTile(tree,id){
 if(!tree)return null;if(tree.tile)return tree.tile===id?null:structuredClone(tree);
 const first=removeTile(tree.first,id),second=removeTile(tree.second,id);
 return !first?second:!second?first:{...tree,first,second};
}
export function moveTile(tree,source,target,edge='center'){
 if(source===target||!tileIds(tree).includes(source)||!tileIds(tree).includes(target))return structuredClone(tree);
 if(!['left','right','top','bottom','center'].includes(edge))fail('Destino inválido.');
 function swap(node){if(node.tile)return {tile:node.tile===source?target:node.tile===target?source:node.tile};return {...node,first:swap(node.first),second:swap(node.second)};}
 if(edge==='center')return swap(tree);
 const result=removeTile(tree,source),before=['left','top'].includes(edge);
 function insert(node){if(node.tile)return node.tile!==target?node:{axis:['left','right'].includes(edge)?'x':'y',ratio:.5,first:{tile:before?source:target},second:{tile:before?target:source}};return {...node,first:insert(node.first),second:insert(node.second)};}
 return insert(result);
}
export function splitAt(tree,path){let node=tree;for(const side of path){if(!['0','1'].includes(side)||node?.tile)return null;node=side==='0'?node?.first:node?.second;}return node;}
export function changeSplit(tree,path,change){
 const next=structuredClone(tree),node=splitAt(next,path);if(!node||node.tile)return next;
 if(change.axis)node.axis=change.axis;if(change.ratio!==undefined)node.ratio=clamp(change.ratio);return next;
}
export function reorderTile(tree,source,target,placement='before'){
 const ids=tileIds(tree);if(source===target||!ids.includes(source)||!ids.includes(target))return structuredClone(tree);
 if(!['before','after'].includes(placement))fail('Posição inválida.');
 ids.splice(ids.indexOf(source),1);ids.splice(ids.indexOf(target)+(placement==='after'?1:0),0,source);
 return treeFromOrder(ids);
}
