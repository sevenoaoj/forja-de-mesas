import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {api} from '../api.mjs';
import {sheetTestBase,sheetAttributeTest,sheetSkillTest} from '../model.mjs';

function makeStore(){
  const rows=new Map();
  return {
    async create(row){rows.set(row.id,structuredClone(row));},
    async get(id){return structuredClone(rows.get(id));},
    async save(row){if(rows.get(row.id)?.rev!==row.rev)return false;rows.set(row.id,structuredClone({...row,rev:row.rev+1}));return true;}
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
