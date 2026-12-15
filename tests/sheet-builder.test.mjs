import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {api} from '../api.mjs';
import {sheetTestBase,sheetAttributeTest,sheetSkillTest} from '../model.mjs';

function makeStore(){
  const rows=new Map(),assets=new Map();
  return {
    assets,
    async create(row){rows.set(row.id,structuredClone(row));},
    async get(id){return structuredClone(rows.get(id));},
    async save(row){if(rows.get(row.id)?.rev!==row.rev)return false;rows.set(row.id,structuredClone({...row,rev:row.rev+1}));return true;},
    async putAsset(key,blob){assets.set(key,blob);},
    async getAsset(key){return assets.get(key)?.stream()||null;},
    async deleteAsset(key){assets.delete(key);}
  };
}

test('nova campanha com modelo minimal nasce com 3 blocos editáveis e aceita modelo completo do Estúdio', async () => {
  const store=makeStore();
  const call=(path,method,key,body)=>api(new Request('http://app/api/campaigns'+path,{method,headers:key?{Authorization:'Bearer '+key}:{},body:body===undefined?undefined:JSON.stringify(body)}),store);
  const created=await (await call('','POST',null,{name:'Mesa Livre',sheetModel:'minimal'})).json();
  assert.equal(created.state.fields.length,3);
  assert.equal(created.state.fields[0].label,'Atributo');
  assert.equal(created.state.fields[1].label,'Vida');
  assert.equal(created.state.fields[2].label,'Anotações');

  // Publicar modelo customizado pelo Estúdio (dado-base 2d6, cor de recurso, estresse ativo, perícia e rolagem)
  const fields=[
    {id:'f-mente',group:'Atributos',label:'Mente',type:'number',initial:'2'},
    {id:'f-san',group:'Recursos',label:'Sanidade',type:'counter',initial:'12/12'}
  ];
  const starter={
    testBase:'2d6',
    bodyStressEnabled:true,
    resourceColors:{'f-san':'#38bdf8'},
    skills:[{id:'sk-inv',name:'Investigar',attribute:'f-mente',base:0,bonus:1,other:0,favorite:true}],
    rollButtons:[{id:'rl-inv',name:'Teste de Mente',formula:'2d6+@{f-mente}'}],
    abilities:[{id:'ab-1',name:'Olhar Clínico',description:'Enxerga detalhes ocultos.'}]
  };
  const schemaRes=await call('/'+created.id+'/action','POST',created.key,{action:'schema',data:{fields,expectedVersion:1,starter}});
  assert.equal(schemaRes.status,200);
  const afterSchema=await schemaRes.json();
  assert.equal(afterSchema.state.sheetStarter.testBase,'2d6');
  assert.equal(afterSchema.state.sheetStarter.bodyStressEnabled,true);
  assert.equal(afterSchema.state.sheetStarter.resourceColors['f-san'],'#38bdf8');

  // Novo personagem criado com o padrão da campanha herda dado-base, cor do recurso e estresse
  const charRes=await call('/'+created.id+'/action','POST',created.key,{action:'character',data:{name:'Arthur',concept:'Detetive',color:'blue'}});
  assert.equal(charRes.status,200);
  const afterChar=await charRes.json();
  const arthur=afterChar.state.characters.find(c=>c.name==='Arthur');
  assert.equal(sheetTestBase(arthur,afterChar.state),'2d6');
  assert.equal(arthur.resourceStyles['f-san'].color,'#38bdf8');
  assert.equal(arthur.bodyStress.enabled,true);
  assert.equal(sheetAttributeTest(afterChar.state,arthur,'f-mente').formula,'2d6+@{f-mente}');
  assert.equal(sheetSkillTest(afterChar.state,arthur,'sk-inv').formula,'2d6+@{f-mente}+1');
});

test('Estúdio de Fichas salva e atualiza modelos extras diretamente sem precisar de ficha prévia', async () => {
  const store=makeStore();
  const call=(path,method,key,body)=>api(new Request('http://app/api/campaigns'+path,{method,headers:key?{Authorization:'Bearer '+key}:{},body:body===undefined?undefined:JSON.stringify(body)}),store);
  const created=await (await call('','POST',null,{name:'Mesa Multi',sheetModel:'minimal'})).json();

  const template={
    name:'Ficha de Nave',
    description:'Para combates espaciais',
    testBase:'1d100',
    fields:[
      {id:'n-casco',group:'Sistemas',label:'Casco',type:'counter',initial:'50/50'},
      {id:'n-manobra',group:'Atributos',label:'Manobra',type:'number',initial:'3'}
    ],
    resourceColors:{'n-casco':'#f59e0b'},
    skills:[],rollButtons:[{id:'rl-ev',name:'Evasão',formula:'1d100+@{n-manobra}'}],abilities:[]
  };
  const saveRes=await call('/'+created.id+'/action','POST',created.key,{action:'sheetTemplateSave',data:{template,shared:true}});
  assert.equal(saveRes.status,200);
  const savedItem=(await saveRes.json()).state.sheetTemplates.items[0];
  assert.equal(savedItem.name,'Ficha de Nave');
  assert.equal(savedItem.testBase,'1d100');
  assert.equal(savedItem.resourceColors['n-casco'],'#f59e0b');

  // Atualizar estrutura completa do modelo diretamente
  const updRes=await call('/'+created.id+'/action','POST',created.key,{action:'sheetTemplateUpdate',data:{id:savedItem.id,expectedVersion:savedItem.version,shared:false,template:{...template,name:'Nave Pesada',testBase:'3d6'}}});
  assert.equal(updRes.status,200);
  const updated=(await updRes.json()).state.sheetTemplates.items[0];
  assert.equal(updated.name,'Nave Pesada');
  assert.equal(updated.testBase,'3d6');
  assert.equal(updated.shared,false);
});

test('renderização do Estúdio de Fichas exibe paleta, palco ao vivo e inspetor e preserva cliques consecutivos', async () => {
  const src=await readFile(new URL('../public/sheet-builder.mjs',import.meta.url),'utf8');
  const mod=await import('data:text/javascript;base64,'+Buffer.from(
    src
      .replace("'../model.mjs'",JSON.stringify(new URL('../model.mjs',import.meta.url).href))
      .replace("'../sheet-layout.mjs'",JSON.stringify(new URL('../sheet-layout.mjs',import.meta.url).href))
      .replace("'./sheet-templates.mjs'",JSON.stringify(new URL('../public/sheet-templates.mjs',import.meta.url).href))
  ).toString('base64'));
  const saved=[];
  const builder=mod.createSheetBuilder({action:async(name,data)=>saved.push({name,data}),esc:s=>String(s??''),report(){},onClose(){},onImport(){}});
  const state={fields:[{id:'f1',group:'Atributos',label:'Coragem',type:'number',initial:'3'}],sheetTemplates:{items:[]}};
  const html=builder.render(state);
  assert.ok(html.includes('Estúdio de Fichas'));
  assert.ok(html.includes('Coragem'));
  assert.ok(html.includes('Dado-base dos testes'));
  assert.ok(html.includes('Layout inicial do Mosaico'));
  assert.ok(html.includes('Prévia Jogador'));

  // Simular múltiplos cliques consecutivos sem perder listeners (innerHTML em vez de outerHTML)
  const listeners=new Map();
  const container={innerHTML:html,addEventListener:(type,fn)=>listeners.set(type,fn),querySelector:()=>null};
  const root={querySelector:sel=>sel==='[data-sheet-builder]'?container:null};
  builder.mount(root,state);
  const click=(match,dataset={})=>listeners.get('click')({target:{closest:sel=>sel===match?{dataset}:null}});
  await click('[data-sb-add-field]',{sbAddField:'number'});
  assert.ok(container.innerHTML.includes('Novo atributo'));
  await click('[data-sb-add-field]',{sbAddField:'counter'});
  assert.ok(container.innerHTML.includes('Novo recurso'));
  await click('[data-sb-preview]');
  assert.ok(container.innerHTML.includes('Voltar à edição'));
  await click('[data-sb-save]');
  assert.equal(saved.length,1);
  assert.equal(saved[0].name,'schema');
  assert.equal(saved[0].data.fields.length,3);

  // Arrastar bloco para reordenar e mover entre seções
  const state2={fields:[
    {id:'a1',group:'Atributos',label:'Força',type:'number',initial:'2'},
    {id:'a2',group:'Atributos',label:'Agilidade',type:'number',initial:'3'},
    {id:'r1',group:'Recursos',label:'Vida',type:'counter',initial:'10/10'}
  ],sheetTemplates:{items:[]}};
  builder.open(state2,'campaign');
  container.innerHTML=builder.render(state2);
  builder.mount(root,state2);
  assert.ok(!container.innerHTML.includes('data-sb-move'));
  assert.ok(container.innerHTML.includes('draggable="true"'));
  const makeTarget=(attr,val)=>({closest:sel=>sel===attr?{dataset:{[attr.replace(/^\[data-sb-([a-z-]+)\]$/,(_,k)=>'sb'+k.replace(/(^|-)([a-z])/g,(_,__,c)=>c.toUpperCase()))]:val},classList:{add(){},remove(){}}}:null});
  listeners.get('dragstart')({target:makeTarget('[data-sb-drag]','field:a2'),dataTransfer:{setData(){}}});
  listeners.get('drop')({preventDefault(){},target:makeTarget('[data-sb-drop]','field:a1')});
  await click('[data-sb-save]');
  assert.deepEqual(saved.at(-1).data.fields.map(f=>f.id),['a2','a1','r1']);
});

test('syncExisting remove barra de Vida das fichas existentes, aceita select/track/cabeçalho e preserva campo pessoal', async () => {
  const store=makeStore();
  const call=(path,method,key,body)=>api(new Request('http://app/api/campaigns'+path,{method,headers:key?{Authorization:'Bearer '+key}:{},body:body===undefined?undefined:JSON.stringify(body)}),store);
  const created=await (await call('','POST',null,{name:'Sem Vida',sheetModel:'minimal'})).json();
  const charRes=await call('/'+created.id+'/action','POST',created.key,{action:'character',data:{name:'Kael',concept:'Viajante',color:'jade'}});
  const kael=(await charRes.json()).state.characters[0];
  // Adiciona campo pessoal na ficha
  await call('/'+created.id+'/action','POST',created.key,{action:'sheetFields',data:{id:kael.id,layout:true,fields:[
    {id:'local-'+'a'.repeat(32),group:'Pessoal',label:'Segredo',type:'text',initial:'Nenhum'}
  ]}});
  // Salva padrão SEM barra de Vida, com select, track e campo no cabeçalho, com syncExisting=true
  const nextFields=[
    {id:'f-age',group:'Identidade',label:'Idade',type:'number',initial:'24',inHeader:true},
    {id:'f-clan',group:'Identidade',label:'Clã',type:'select',options:['Lobo','Corvo','Urso'],initial:'Lobo',inHeader:true},
    {id:'f-corrupt',group:'Recursos',label:'Corrupção',type:'track',initial:'0/5',trackStyle:'dots'}
  ];
  const starter={
    testBase:'2d6',
    identity:{nameLabel:'Codinome',conceptLabel:'Arquétipo',showConcept:true,showPortrait:true},
    modules:{skills:{enabled:false,label:'Perícias'},abilities:{enabled:true,label:'Poderes'},rolls:{enabled:true,label:'Rolagens'},dice:{enabled:true,label:'Dados'},companions:{enabled:true,label:'Pets'}}
  };
  const schemaRes=await call('/'+created.id+'/action','POST',created.key,{action:'schema',data:{fields:nextFields,expectedVersion:1,starter,syncExisting:true}});
  assert.equal(schemaRes.status,200);
  const updated=(await schemaRes.json()).state;
  const kaelAfter=updated.characters[0];
  // Vida (m-hp) foi removida, mas campo pessoal continua!
  assert.equal(kaelAfter.layout.some(f=>f.id==='m-hp'),false);
  assert.equal(kaelAfter.layout.some(f=>f.id==='local-'+'a'.repeat(32)),true);
  assert.equal(kaelAfter.values['m-hp'],undefined);
  assert.equal(updated.sheetStarter.identity.conceptLabel,'Arquétipo');
  assert.equal(updated.sheetStarter.modules.companions.enabled,true);
  // Marcar trilha de caixas via sheetTrack e editar select via sheetValue
  const trackRes=await call('/'+created.id+'/action','POST',created.key,{action:'sheetTrack',data:{id:kael.id,field:'f-corrupt',value:3}});
  assert.equal(trackRes.status,200);
  assert.equal((await trackRes.json()).state.characters[0].values['f-corrupt'],'3/5');
  const badSelect=await call('/'+created.id+'/action','POST',created.key,{action:'sheetValue',data:{id:kael.id,field:'f-clan',before:'Lobo',value:'Invalido'}});
  assert.equal(badSelect.status,400);
  const okSelect=await call('/'+created.id+'/action','POST',created.key,{action:'sheetValue',data:{id:kael.id,field:'f-clan',before:'Lobo',value:'Corvo'}});
  assert.equal(okSelect.status,200);
  assert.equal((await okSelect.json()).state.characters[0].values['f-clan'],'Corvo');
});

test('múltiplos retratos atualizam token vinculado, pets são editáveis pelo jogador, tokens aceitam 0.25..8 e itens têm trilha', async () => {
  const store=makeStore();
  const call=(path,method,key,body)=>api(new Request('http://app/api/campaigns'+path,{method,headers:key?{Authorization:'Bearer '+key}:{},body:body===undefined?undefined:JSON.stringify(body)}),store);
  const raw=(path,init)=>api(new Request('http://app/api/campaigns'+path,init),store);
  const created=await (await call('','POST',null,{name:'Pets e Itens',example:true})).json();
  const member='b'.repeat(64);
  await call('/'+created.id+'/join','POST',created.invite,{key:member});
  await call('/'+created.id+'/action','POST',member,{action:'characterClaim',data:{id:'lyra'}});

  const png=new Uint8Array([137,80,78,71,13,10,26,10,0,0,0,1]);
  // Jogador envia retrato principal e retrato extra da sua própria ficha
  const up1=await raw('/'+created.id+'/portrait',{method:'POST',headers:{Authorization:'Bearer '+member,'Content-Type':'image/png','X-File-Name':'main.png','X-Character-Id':'lyra'},body:png});
  assert.equal(up1.status,201);
  const mainId=(await up1.json()).state.characters.find(c=>c.id==='lyra').portrait.id;
  const up2=await raw('/'+created.id+'/portrait',{method:'POST',headers:{Authorization:'Bearer '+member,'Content-Type':'image/png','X-File-Name':'wolf.png','X-Character-Id':'lyra','X-Portrait-Variant':'extra','X-Portrait-Label':encodeURIComponent('Forma Lupina'),'X-Portrait-Activate':'1'},body:png});
  assert.equal(up2.status,201);
  const afterExtra=await up2.json();
  const extraId=afterExtra.state.characters.find(c=>c.id==='lyra').portraits[0].id;
  assert.equal(afterExtra.state.tokens.find(t=>t.characterId==='lyra').linkedPortrait,extraId);
  // Alternar retrato ativo de volta ao principal atualiza o token sem novo upload
  const sw=await call('/'+created.id+'/action','POST',member,{action:'sheetPortraitSelect',data:{id:'lyra',portraitId:mainId}});
  assert.equal(sw.status,200);
  assert.equal((await sw.json()).state.tokens.find(t=>t.characterId==='lyra').linkedPortrait,mainId);

  // Jogador cria pet, envia foto do pet e remove pet limpando asset
  const petRes=await call('/'+created.id+'/action','POST',member,{action:'companionSave',data:{id:'lyra',name:'Fenrir',role:'Lobo',stats:[{label:'Vínculo',value:'3'}],notes:'Leal'}});
  assert.equal(petRes.status,200);
  const petId=(await petRes.json()).state.characters.find(c=>c.id==='lyra').companions[0].id;
  const petPicRes=await raw('/'+created.id+'/portrait',{method:'POST',headers:{Authorization:'Bearer '+member,'Content-Type':'image/png','X-File-Name':'fenrir.png','X-Character-Id':'lyra','X-Portrait-Variant':'companion','X-Companion-Id':petId},body:png});
  assert.equal(petPicRes.status,201);
  const petAssetId=(await petPicRes.json()).state.characters.find(c=>c.id==='lyra').companions[0].portrait.id;
  assert.equal(store.assets.has(created.id+'/'+petAssetId),true);
  // Mestre envia pet com foto para a mesa (herda retrato sem erro de validação)
  const petOnMap=await call('/'+created.id+'/action','POST',created.key,{action:'tokenAdd',data:{name:'Fenrir',size:0.5,companionCharacterId:'lyra',companionId:petId}});
  assert.equal(petOnMap.status,200);
  const petMapToken=(await petOnMap.json()).state.tokens.at(-1);
  assert.equal(petMapToken.portrait?.id,petAssetId);
  assert.equal(petMapToken.size,0.5);
  // Remover token do mapa antes de remover pet libera a limpeza do asset ao excluir o pet
  assert.equal((await call('/'+created.id+'/action','POST',created.key,{action:'tokenDelete',data:{id:petMapToken.id}})).status,200);
  assert.equal(store.assets.has(created.id+'/'+petAssetId),true);
  const delPet=await call('/'+created.id+'/action','POST',member,{action:'companionDelete',data:{id:'lyra',companionId:petId}});
  assert.equal(delPet.status,200);
  assert.equal(store.assets.has(created.id+'/'+petAssetId),false);

  // Token aceita tamanho fracionário (0.5 para pet) e grande (6), rejeitando fora de 0.25..8
  const petTok=await call('/'+created.id+'/action','POST',created.key,{action:'tokenAdd',data:{name:'Fenrir',size:0.5}});
  assert.equal(petTok.status,200);
  assert.equal((await petTok.json()).state.tokens.at(-1).size,0.5);
  const bigTok=await call('/'+created.id+'/action','POST',created.key,{action:'tokenAdd',data:{name:'Dragão',size:6}});
  assert.equal(bigTok.status,200);
  assert.equal((await bigTok.json()).state.tokens.at(-1).size,6);
  const badTok=await call('/'+created.id+'/action','POST',created.key,{action:'tokenAdd',data:{name:'Inválido',size:10}});
  assert.equal(badTok.status,400);

  // Item com trilha (ex.: Corrupção Mental) entregue ao jogador e marcada por ele
  const itemRes=await call('/'+created.id+'/action','POST',created.key,{action:'itemSave',data:{name:'Amuleto Sombrio',kind:'gear',track:{label:'Corrupção Mental',max:5,value:0,style:'dots'}}});
  assert.equal(itemRes.status,200);
  const catalogId=(await itemRes.json()).state.inventory[0].id;
  const grantRes=await call('/'+created.id+'/action','POST',created.key,{action:'itemGrant',data:{id:catalogId,version:1,characterId:'lyra',quantity:1}});
  const ownedItem=(await grantRes.json()).state.inventory.find(i=>i.characterId==='lyra');
  const tickRes=await call('/'+created.id+'/action','POST',member,{action:'itemTrack',data:{id:ownedItem.id,version:ownedItem.version,value:2}});
  assert.equal(tickRes.status,200);
  assert.equal((await tickRes.json()).state.inventory.find(i=>i.id===ownedItem.id).track.value,2);
});
