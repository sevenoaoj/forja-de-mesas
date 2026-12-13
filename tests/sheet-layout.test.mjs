import test from 'node:test';
import assert from 'node:assert/strict';
import {api} from '../api.mjs';
import {newCampaign,sheetFields} from '../model.mjs';
import {
 BENTO_COLUMNS,BENTO_SPANS,bentoPresets,sheetBentoPreset,
 sheetModules,tileIds,defaultSheetAppearance,sheetAppearance,validateSheetAppearance,
 reorderTile,removeTile,sheetLayoutTemplate,sheetThemeVariables,sheetToneDefaults
} from '../sheet-layout.mjs';
import {renderSheetMosaic,renderSheetLayoutEditor,sheetThemeStyle,dropEdge,createSheetMosaic} from '../public/sheet-mosaic.mjs';

const state=newCampaign('Layout',true),character=state.characters[0];

test('presets Bento 12 colunas geram layouts limpos com widgets compostos e sem duplicatas',()=>{
 for(const presetId of Object.keys(bentoPresets)){
  const built=sheetBentoPreset(state,character,presetId);
  const ids=tileIds(built.tree);
  assert.ok(ids.includes('hero'));
  assert.ok(ids.includes('group:attributes'));
  assert.ok(ids.includes('group:resources'));
  assert.equal(new Set(ids).size,ids.length);
  const validated=validateSheetAppearance({...defaultSheetAppearance(state,character),tree:built.tree,tiles:built.tiles,options:{...defaultSheetAppearance(state,character).options,preset:presetId}},state,character);
  assert.equal(validated.options.layout,'bento');
  assert.equal(validated.options.columns,BENTO_COLUMNS);
  assert.equal(validated.options.preset,presetId);
 }
});

test('modelos legados em grade e divisórias são migrados automaticamente para Bento sem perder dados',()=>{
 const legacyTree=sheetLayoutTemplate([{id:'portrait',weight:3},{id:'field:f1',weight:1.5},{id:'skills',weight:5}],'balanced');
 const legacy={
  version:2,
  tree:legacyTree,
  hidden:['field:f2'],
  tiles:{portrait:{title:'Meu retrato',span:2,accent:'#aabbcc'},skills:{span:3}},
  options:{layout:'tiling',columns:3,accent:'#123456',font:'serif',density:'compact'}
 };
 const before=structuredClone(legacy);
 const migrated=sheetAppearance(state,{...character,appearance:legacy});
 assert.deepEqual(legacy,before);
 assert.equal(migrated.options.layout,'bento');
 assert.equal(migrated.options.columns,12);
 assert.equal(migrated.options.font,'serif');
 assert.equal(migrated.options.accent,'#123456');
 assert.equal(migrated.tiles.portrait.title,'Meu retrato');
 assert.equal(migrated.tiles.portrait.span,8);
 assert.equal(migrated.tiles.skills.span,12);
 assert.equal(migrated.tiles.portrait.accent,'#aabbcc');
 assert.ok(tileIds(migrated.tree).includes('portrait'));
 assert.ok(!tileIds(migrated.tree).includes('field:f2'));
 // Campos novos adicionados à campanha entram em layouts legados baseados em field:*
 const withNewField={...structuredClone(character),appearance:legacy,layout:[...sheetFields(state,character),{id:'new',label:'Novo recurso',type:'counter',group:'Recursos',initial:'1/2'}]};
 const updated=sheetAppearance(state,withNewField);
 assert.ok(tileIds(updated.tree).includes('field:new'));
});

test('validação rejeita módulos duplicados, CSS externo, spans/variantes inválidos e árvores profundas',()=>{
 const appearance=defaultSheetAppearance(state,character);
 for(const patch of [
  {tree:{axis:'x',ratio:.5,first:{tile:'hero'},second:{tile:'hero'}}},
  {tree:{tile:'alheio'}},
  {hidden:['hero']},
  {options:{...appearance.options,accent:'red; background:url(https://evil)'}},
  {options:{...appearance.options,font:'url(https://evil)'}},
  {options:{...appearance.options,height:99999}},
  {options:{...appearance.options,layout:'arbitrary'}},
  {options:{...appearance.options,columns:4}},
  {tiles:{hero:{title:'x'.repeat(81)}}},
  {tiles:{hero:{span:5}}},
  {tiles:{hero:{variant:'neon'}}},
  {tiles:{hero:{height:'huge'}}}
 ])assert.throws(()=>validateSheetAppearance({...appearance,...patch},state,character),error=>error.status===400);
 let deep={tile:'hero'};for(let i=0;i<26;i++)deep={axis:'x',ratio:.5,first:deep,second:{tile:'skills'}};
 assert.throws(()=>validateSheetAppearance({...appearance,tree:deep},state,character),error=>error.status===400);
});

async function room(){
 const rows=new Map(),store={async get(id){return structuredClone(rows.get(id));},async create(row){rows.set(row.id,structuredClone(row));},async save(row){await Promise.resolve();if(rows.get(row.id).rev!==row.rev)return false;rows.set(row.id,structuredClone({...row,rev:row.rev+1}));return true;}};
 const request=(path,method,key,body)=>api(new Request('http://app/api/campaigns'+path,{method,headers:key?{Authorization:'Bearer '+key}:{},body:body===undefined?undefined:JSON.stringify(body)}),store);
 const created=await(await request('','POST',null,{name:'Personalização',example:true})).json(),base='/'+created.id;
 const member='e'.repeat(64);await request(base+'/join','POST',created.invite,{key:member});
 const action=(action,data,key=member)=>request(base+'/action','POST',key,{action,data});await action('characterClaim',{id:'lyra'});
 const view=async(key=member)=>(await request(base,'GET',key)).json();
 return {rows,created,member,base,request,action,view};
}

test('jogador salva mosaico Bento e notas rápidas, mestre recebe e outros jogadores recebem só resumo',async()=>{
 const r=await room(),before=(await r.view()).state.characters[0];
 const appearance=defaultSheetAppearance(state,before);
 appearance.tiles.hero={...appearance.tiles.hero,span:6,variant:'accent',title:'Heroína'};
 appearance.options.font='serif';
 appearance.options.accent='#123456';
 const reply=await r.action('sheetAppearance',{id:'lyra',expectedVersion:0,appearance});assert.equal(reply.status,200);
 const own=(await reply.json()).state.characters[0];
 assert.equal(own.appearance.version,1);
 assert.equal(own.appearance.tiles.hero.span,6);
 assert.equal(own.appearance.tiles.hero.variant,'accent');
 assert.deepEqual(own.values,before.values);
 const master=(await r.view(r.created.key)).state.characters[0];assert.deepEqual(master.appearance,own.appearance);
 const guest=await r.view(r.created.invite);assert.equal(guest.state.characters[0].appearance,undefined);
 assert.equal((await r.action('sheetAppearance',{id:'dorian',expectedVersion:0,appearance})).status,403);
 assert.equal((await r.action('sheetAppearance',{id:'lyra',expectedVersion:0,appearance},r.created.invite)).status,403);
 assert.equal((await r.action('sheetAppearance',{id:'lyra',expectedVersion:0,appearance})).status,409);
 // Notas rápidas salvas via sheetValue com isolamento de permissão
 const noteReply=await r.action('sheetValue',{id:'lyra',property:'notes',before:'',value:'Pista da torre norte'});
 assert.equal(noteReply.status,200);
 assert.equal((await r.view()).state.characters[0].notes,'Pista da torre norte');
 assert.equal((await r.view(r.created.invite)).state.characters[0].notes,undefined);
 assert.equal((await r.action('sheetCounter',{id:'lyra',field:'f4',step:-1})).status,200);
 assert.equal((await r.view()).state.characters[0].values.f4,'17/22');
});

test('edições concorrentes preservam a primeira aparência salva e não mudam valores',async()=>{
 const r=await room(),appearance=defaultSheetAppearance(state,character);
 const replies=await Promise.all([
  r.action('sheetAppearance',{id:'lyra',expectedVersion:0,appearance}),
  r.action('sheetAppearance',{id:'lyra',expectedVersion:0,appearance:{...appearance,options:{...appearance.options,font:'mono'}}})
 ]);
 assert.deepEqual(replies.map(reply=>reply.status).sort(),[200,409]);
 assert.equal((await r.view()).state.characters[0].values.f1,'1');
});

test('renderização Bento escapa títulos, expõe barra enxuta, drawer de widgets e alça de resize direto',()=>{
 const appearance=defaultSheetAppearance(state,character);
 appearance.tiles.hero={...appearance.tiles.hero,title:'<script>Hero</script>'};
 const html=renderSheetMosaic(state,character,appearance,{editing:true,renderModule:id=>'<p>'+id+'</p>'});
 assert.ok(html.includes('&lt;script&gt;'));
 assert.ok(!html.includes('<script>'));
 assert.ok(html.includes('layout-bento'));
 assert.ok(html.includes('data-sheet-drag="hero"'));
 assert.ok(html.includes('data-sheet-span-resize="hero"'));
 assert.ok(html.includes('data-mosaic-variant="hero"'));
 assert.ok(html.includes('data-mosaic-height="hero"'));
 const editor=renderSheetLayoutEditor(state,character,appearance,true,true);
 assert.ok(editor.includes('data-mosaic-drawer'));
 assert.ok(editor.includes('data-mosaic-preset="tactical"'));
 assert.ok(editor.includes('data-mosaic-visible="inventory"'));
 assert.ok(editor.includes('data-mosaic-visible="notes"'));
 assert.ok(editor.includes('Salvar mosaico'));
 const rect={left:0,top:0,width:100,height:100};
 assert.equal(dropEdge(rect,5,50),'left');
 assert.equal(dropEdge(rect,95,50),'right');
 assert.equal(dropEdge(rect,50,50),'center');
});

class Node extends EventTarget{
 constructor(dataset={}){
  super();this.dataset=dataset;
  this.style={setProperty(key,value){this[key]=value;}};
  this.classes=new Set();
  this.classList={
   add:key=>this.classes.add(key),
   remove:key=>this.classes.delete(key),
   contains:key=>this.classes.has(key),
   toggle:(key,force)=>force===undefined?(this.classes.has(key)?this.classes.delete(key):this.classes.add(key)):(force?this.classes.add(key):this.classes.delete(key))
  };
  this.hidden=false;
 }
 closest(selector){
  const match=/^\[data-([a-z-]+)\]$/.exec(selector);
  if(match){const key=match[1].replace(/-([a-z])/g,(_,ch)=>ch.toUpperCase());if(Object.hasOwn(this.dataset,key))return this;}
  return this.parent?.closest(selector)||null;
 }
 matches(selector){return this.closest(selector)===this;}
 setPointerCapture(id){this.pointer=id;}
 setAttribute(key,value){this[key]=value;}
 focus(){this.focused=true;}
 querySelector(){return null;}
 querySelectorAll(){return [];}
 getBoundingClientRect(){return {left:0,top:0,width:400,height:120};}
}

function editorFixture(packingFactory){
 const root=new Node(),leafA=new Node({sheetLeaf:'hero',span:'4'}),leafB=new Node({sheetLeaf:'skills',span:'6'});
 const handle=new Node({sheetDrag:'hero'}),resizeHandle=new Node({sheetSpanResize:'hero'}),status=new Node();
 handle.parent=leafA;resizeHandle.parent=leafA;
 const grid=new Node();grid.getBoundingClientRect=()=>({left:0,top:0,width:1200,height:600});
 const canvas=new Node();canvas.classList.add('layout-grid');
 const all=[leafA,leafB,handle,resizeHandle,status];
 let renders=0;const errors=[];
 root.contains=node=>all.includes(node);
 root.querySelectorAll=selector=>selector==='[data-drop-edge]'?all.filter(n=>n.dataset.dropEdge):selector==='.is-dragging'?all.filter(n=>n.classes.has('is-dragging')):selector==='.is-resizing'?all.filter(n=>n.classes.has('is-resizing')):[];
 root.querySelector=selector=>selector==='[data-sheet-layout-status]'?status:selector==='.sheet-mosaic-grid'?grid:selector==='[data-sheet-mosaic]'?(packingFactory?canvas:null):null;
 const doc={elementFromPoint:()=>leafB};
 const controller=createSheetMosaic({render:()=>renders++,report:message=>errors.push(message),document:doc,...(packingFactory?{packingFactory}:{})});
 controller.sync(state,character,'room/lyra');controller.begin();controller.mount(root);
 const fire=(type,target,extra={})=>{const event=new Event(type,{cancelable:true});Object.defineProperties(event,{target:{value:target},...Object.fromEntries(Object.entries(extra).map(([key,value])=>[key,{value}]))});root.dispatchEvent(event);return event;};
 return {controller,root,leafA,leafB,handle,resizeHandle,status,fire,errors,get renders(){return renders;}};
}

test('redimensionamento direto na borda e por teclado ajusta span Bento com desfazer e refazer',()=>{
 const previews=[];
 const f=editorFixture(()=>({begin(){},preview(){return null;},previewSpan(id,span){previews.push([id,span]);},finish(){return [];},cancel(){},dispose(){},refresh(){}}));
 f.fire('pointerdown',f.resizeHandle,{button:0,pointerId:2,clientX:400,clientY:60});
 f.fire('pointermove',f.resizeHandle,{pointerId:2,clientX:800,clientY:60});
 assert.deepEqual(previews.at(-1),['hero',8]);
 f.fire('pointerup',f.resizeHandle,{pointerId:2});
 assert.equal(f.controller.appearance.tiles.hero.span,8);
 assert.equal(f.controller.canUndo,true);
 // Teclado: ArrowRight avança de 8 -> 9
 f.fire('keydown',f.resizeHandle,{key:'ArrowRight'});
 assert.equal(f.controller.appearance.tiles.hero.span,9);
 f.controller.undo();
 assert.equal(f.controller.appearance.tiles.hero.span,8);
 assert.equal(f.controller.canRedo,true);
 f.controller.redo();
 assert.equal(f.controller.appearance.tiles.hero.span,9);
 assert.deepEqual(f.errors,[]);
 f.controller.dispose();
});

test('setas, presets e adicionar/remover widgets funcionam em rascunho reversível',()=>{
 const f=editorFixture(),step=new Node({sheetStep:'hero',direction:'1'});
 f.fire('click',step);
 assert.equal(tileIds(f.controller.appearance.tree)[1],'hero');
 f.controller.undo();
 assert.equal(tileIds(f.controller.appearance.tree)[0],'hero');
 // Adicionar inventário rápido
 const toggle=new Node({mosaicVisible:'inventory'});toggle.checked=true;
 f.fire('change',toggle);
 assert.ok(tileIds(f.controller.appearance.tree).includes('inventory'));
 // Aplicar preset narrativo
 const presetBtn=new Node({mosaicPreset:'narrative'});
 f.fire('click',presetBtn);
 assert.equal(f.controller.appearance.options.preset,'narrative');
 assert.ok(tileIds(f.controller.appearance.tree).includes('notes'));
 // Variantes e altura
 const variantSel=new Node({mosaicVariant:'hero'});variantSel.value='kpi';f.fire('change',variantSel);
 const heightSel=new Node({mosaicHeight:'notes'});heightSel.value='md';f.fire('change',heightSel);
 assert.equal(f.controller.appearance.tiles.hero.variant,'kpi');
 assert.equal(f.controller.appearance.tiles.notes.height,'md');
 f.controller.discard();
 assert.equal(f.controller.editing,false);
 f.controller.dispose();
});

test('grade reativa confirma a prévia só ao soltar e desfaz a movimentação inteira',()=>{
 let finished=0,cancelled=0,previews=0;
 const original=tileIds(defaultSheetAppearance(state,character).tree),next=[...original.filter(id=>id!=='hero'),'hero'];
 const f=editorFixture(()=>({begin(){},preview(){previews++;return next;},previewSpan(){},finish(){finished++;return next;},cancel(){cancelled++;},dispose(){},refresh(){}}));
 const before=structuredClone(f.controller.appearance.tree);
 f.fire('pointerdown',f.handle,{button:0,pointerId:11,clientX:0,clientY:0});f.fire('pointermove',f.handle,{pointerId:11,clientX:400,clientY:300});
 assert.ok(previews>0);assert.deepEqual(f.controller.appearance.tree,before);assert.equal(f.controller.canUndo,false);
 f.fire('keydown',f.handle,{key:'Escape'});assert.ok(cancelled>0);assert.deepEqual(f.controller.appearance.tree,before);
 f.fire('pointerdown',f.handle,{button:0,pointerId:12,clientX:0,clientY:0});f.fire('pointermove',f.handle,{pointerId:12,clientX:400,clientY:300});f.fire('pointerup',f.handle,{pointerId:12});
 assert.equal(finished,1);assert.deepEqual(tileIds(f.controller.appearance.tree),next);assert.equal(f.controller.canUndo,true);
 f.controller.undo();assert.deepEqual(f.controller.appearance.tree,before);assert.equal(f.controller.canUndo,false);f.controller.dispose();
});

test('paleta por seção aparece nas duas leituras e a cor do bloco tem prioridade na personalizada',()=>{
 const appearance=defaultSheetAppearance(state,character);
 appearance.options.tones.attributes='#11aacc';
 appearance.tiles.hero={...appearance.tiles.hero,accent:'#aabbcc'};
 const own={...character,appearance},before=structuredClone(own),custom=renderSheetMosaic(state,own,appearance,{editing:true,renderModule:id=>id});
 assert.ok(custom.includes('--tone-attributes:#11aacc'));
 assert.ok(custom.includes('--section-accent:#aabbcc'));
 assert.ok(custom.includes('data-mosaic-block-accent="hero"'));
 const standard=sheetThemeStyle(state,own);
 assert.ok(standard.includes('--tone-attributes:#11aacc'));
 assert.deepEqual(own,before);
 const legacy=structuredClone(appearance);delete legacy.options.tones;
 assert.deepEqual(sheetAppearance(state,{...character,appearance:legacy}).options.tones,sheetToneDefaults);
 assert.equal(sheetThemeVariables(appearance.options)['--tone-resources'],sheetToneDefaults.resources);
});

test('Estúdio de Fichas define preset Bento padrão da campanha para novas fichas',async()=>{
 const r=await room();
 const fields=sheetFields(state,character);
 const schemaRes=await r.action('schema',{fields,expectedVersion:0,starter:{skills:[],abilities:[],rollButtons:[],masteries:[],mosaicPreset:'caster'}},r.created.key);
 assert.equal(schemaRes.status,200);
 const updatedState=(await schemaRes.json()).state;
 assert.equal(updatedState.sheetStarter.mosaicPreset,'caster');
 const appearance=defaultSheetAppearance(updatedState,updatedState.characters[0]);
 assert.equal(appearance.options.preset,'caster');
 assert.equal(appearance.tiles['group:resources'].span,8);
});
