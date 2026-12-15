import test from 'node:test';
import assert from 'node:assert/strict';
import {mutateInventory,inventoryView} from '../inventory-model.mjs';
import {resolveBagLayout,autoPackBag,defaultBagConfig} from '../inventory-bag-model.mjs';
import {publicState} from '../access.mjs';
import {newCampaign} from '../model.mjs';
import {renderInventory,itemDetails,sheetInventory,itemEditor} from '../public/inventory.mjs';
import {renderJournal} from '../public/journal.mjs';
import {api} from '../api.mjs';
const master={master:true},alice={memberId:'alice'},bob={memberId:'bob'};
const seed=()=>({...newCampaign('Teste',true),characters:[{id:'a',name:'Ana',ownerId:'alice'},{id:'b',name:'Beto',ownerId:'bob'},{id:'hidden',name:'Oculto',ownerId:'alice',hidden:true}],journal:[{id:'j',version:1,title:'Relíquia',body:'História',gmNotes:'SEGREDO DIÁRIO',audience:'private'}]});
function prepare(s,data={}){mutateInventory(s,'itemSave',{name:'Poção',weight:0.5,gmNotes:'SEGREDO ITEM',journalId:'j',...data},master);return s.inventory.at(-1);}
function grant(s,e,characterId='a'){mutateInventory(s,'itemGrant',{id:e.id,version:e.version,characterId,quantity:3},master);return s.inventory.at(-1);}
test('catálogo privado, cópias independentes e filtragem de segredos e vínculos',()=>{
 const s=seed(),template=prepare(s);assert.deepEqual(inventoryView(s,alice),[]);const instance=grant(s,template);grant(s,template,'b');grant(s,template,'hidden');
 const safe=publicState(s,alice).inventory;assert.equal(safe.length,1);assert.equal(safe[0].id,instance.id);assert.equal(safe[0].gmNotes,undefined);assert.equal(safe[0].sourceId,undefined);assert.equal(safe[0].journalId,'');assert.deepEqual(inventoryView(s,{guest:true}),[]);
 s.journal[0].audience='selected';s.journal[0].recipientIds=['a'];assert.equal(inventoryView(s,alice)[0].journalId,'j');assert.equal(inventoryView(s,bob)[0].journalId,'');
 mutateInventory(s,'itemSave',{id:template.id,version:1,name:'Poção melhorada',weight:2},master);assert.equal(s.inventory.find(e=>e.id===instance.id).name,'Poção');
 mutateInventory(s,'itemDelete',{id:template.id,version:2},master);assert.equal(s.inventory.length,0);
});
test('portador gerencia apenas quantidade, equipamento e notas com conflito de versão',()=>{
 const s=seed(),e=grant(s,prepare(s));const before=JSON.stringify(s);
 for(const action of ['itemSave','itemGrant','itemDelete','itemManage'])assert.throws(()=>mutateInventory(s,action,{id:e.id,version:1},bob),{status:403});
 assert.throws(()=>mutateInventory(s,'itemManage',{id:e.id,version:0},alice),{status:409});assert.equal(JSON.stringify(s),before);
 mutateInventory(s,'itemManage',{id:e.id,version:1,quantity:2,equipped:true,notes:'Meu item',name:'hack',gmNotes:'hack'},alice);const updated=s.inventory.at(-1);assert.equal(updated.name,'Poção');assert.equal(updated.gmNotes,'SEGREDO ITEM');assert.equal(updated.quantity,2);assert.equal(updated.version,2);
 assert.throws(()=>mutateInventory(s,'itemManage',{id:e.id,version:2,quantity:0,equipped:true},alice),{status:400});
 s.characters[0].hidden=true;assert.throws(()=>mutateInventory(s,'itemManage',{id:e.id,version:2,quantity:1,equipped:false},alice),{status:403});
});
test('validações são atômicas e retratos recusam esquemas executáveis',()=>{
 const s=seed();for(const data of [{name:''},{accent:'red'},{accent:'#123'},{accent:{value:'#ffffff'}},{accent:'#abcdef;display:none'},{kind:'__proto__'},{portrait:'https://example.com/new.png'},{portrait:{id:'forged'}},{portrait:'javascript:alert(1)'},{portrait:'data:image/svg+xml,evil'},{weight:-1},{weight:'NaN'},{journalId:'missing'}])assert.throws(()=>prepare(s,data),{status:400});assert.equal(s.inventory,undefined);
 const e=prepare(s);for(const data of [{characterId:'missing'},{characterId:'a',quantity:1.5},{characterId:'a',quantity:0}])assert.throws(()=>mutateInventory(s,'itemGrant',{id:e.id,version:1,...data},master),{status:400});assert.equal(s.inventory.length,1);
 const before=JSON.stringify(s);s.inventory=Array.from({length:1000},(_,i)=>({...e,id:String(i)}));assert.throws(()=>prepare(s),{status:413});assert.equal(s.inventory.length,1000);assert.ok(before);
});
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ui={esc,head:(a,b,c)=>a+b+c,button:(label,act,style,icon,id)=>'<button data-act="'+act+'" data-id="'+esc(id)+'">'+esc(label)+'</button>'};
test('interface escapa conteúdo, busca sem acentos e integra ficha e diário sem segredos',()=>{
 const s=seed(),template=prepare(s,{name:'Poção <script>',description:'<img src=x>'});template.portrait='https://example.com/potion.png';const e=grant(s,template);s.journal[0].audience='all';const row={master:false,state:publicState(s,alice)},safe=row.state.inventory[0];
 const html=renderInventory(row,ui,{scope:'all',query:'pocao'});assert.ok(html.includes('&lt;script&gt;'));assert.ok(!html.includes('<script>'));assert.ok(sheetInventory(s.characters[0],row,ui).includes('1,5 kg'));
 const details=itemDetails(safe,row,ui);assert.ok(details.includes('História'));assert.ok(!details.includes('SEGREDO'));assert.ok(!details.includes('itemEdit'));assert.ok(details.includes('&lt;img'));
 assert.ok(renderJournal(row,ui).includes('data-act="itemOpen"'));s.journal[0].audience='private';const privateRow={master:false,state:publicState(s,alice)};assert.ok(!itemDetails(privateRow.state.inventory[0],privateRow,ui).includes('História'));
});
test('API persiste inventário, aplica permissões e mantém versões entre requisições',async()=>{
 const rows=new Map(),store={async create(row){rows.set(row.id,structuredClone(row));},async get(id){return structuredClone(rows.get(id));},async save(row){if(rows.get(row.id).rev!==row.rev)return false;rows.set(row.id,structuredClone({...row,rev:row.rev+1}));return true;}};
 const call=(path,method,key,body)=>api(new Request('http://app/api/campaigns'+path,{method,headers:key?{Authorization:'Bearer '+key}:{},body:body===undefined?undefined:JSON.stringify(body)}),store);
 const campaign=await(await call('','POST',null,{name:'Itens',example:true})).json(),key='a'.repeat(64);
 await call('/'+campaign.id+'/join','POST',campaign.invite,{key});const act=(action,data,gm=false)=>call('/'+campaign.id+'/action','POST',gm?campaign.key:key,{action,data});
 await act('characterClaim',{id:'lyra'});let response=await act('itemSave',{name:'Espada',gmNotes:'Privado'},true);assert.equal(response.status,200);let template=(await response.json()).state.inventory[0];
 assert.equal((await act('itemSave',{name:'Hack'})).status,403);response=await act('itemGrant',{id:template.id,version:1,characterId:'lyra',quantity:1},true);assert.equal(response.status,200);
 const view=await(await call('/'+campaign.id,'GET',key)).json();assert.equal(view.state.inventory.length,1);const item=view.state.inventory[0];assert.equal(item.gmNotes,undefined);
 assert.equal((await act('itemManage',{id:item.id,version:1,quantity:1,equipped:true})).status,200);assert.equal((await act('itemManage',{id:item.id,version:1,quantity:0,equipped:false})).status,409);
 const latest=await(await call('/'+campaign.id,'GET',key)).json();assert.equal(latest.state.inventory[0].equipped,true);
});

test('cor do item é validada, preservada nas cópias e legível no inventário',()=>{
 const s=seed(),template=prepare(s,{accent:'#12ABEF'});assert.equal(template.accent,'#12abef');const copy=grant(s,template);assert.equal(copy.accent,'#12abef');
 mutateInventory(s,'itemSave',{id:template.id,version:1,name:'Poção azul',accent:'#331199'},master);assert.equal(s.inventory.find(e=>e.id===copy.id).accent,'#12abef');
 mutateInventory(s,'itemSave',{id:template.id,version:2,name:'Poção azul'},master);assert.equal(s.inventory[0].accent,'#331199');
 const row={master:false,state:publicState(s,alice)};assert.match(renderInventory(row,ui,{scope:'all'}),/--item-accent:#12abef/);assert.match(itemDetails(row.state.inventory[0],row,ui),/--item-glow:18,171,239/);
});

test('consumível antigo tem um uso por unidade e a barra respeita os limites',()=>{
 const s=seed(),template=prepare(s,{kind:'consumable'}),copy=grant(s,template);
 delete copy.uses;delete copy.usesPerUnit;
 assert.equal(inventoryView(s,alice)[0].uses,3);
 const step=delta=>mutateInventory(s,'itemUse',{id:copy.id,version:s.inventory.at(-1).version,delta},alice);
 assert.throws(()=>step(1),{status:409});step(-1);step(-1);step(-1);
 assert.throws(()=>step(-1),{status:409});step(1);
 assert.equal(inventoryView(s,alice)[0].uses,1);assert.equal(inventoryView(s,alice)[0].quantity,3);
});

test('celular entrega mensagens consultáveis e categorias próprias conservam o conteúdo',()=>{
 const s=seed(),phone=prepare(s,{kind:'phone',origin:'Arquivo 7',content:'Ana\nAbra <o cofre>\n\nRui\nCheguei.'});
 grant(s,phone);
 const e=inventoryView(s,alice)[0],html=itemDetails(e,{state:{journal:[]},characterId:'a'},ui);
 assert.match(html,/reading-phone/);assert.match(html,/<strong>Ana<\/strong>/);assert.match(html,/Abra &lt;o cofre&gt;/);
 assert.match(html,/<strong>Rui<\/strong>/);assert.doesNotMatch(html,/SEGREDO ITEM/);
 assert.deepEqual(inventoryView(s,bob),[]);
 const custom=prepare(s,{kind:'custom',categoryName:'Fita cassete',content:'Transcrição'});
 assert.match(itemDetails(custom,{state:{journal:[]},master:true},ui),/Transcrição/);
 assert.throws(()=>prepare(s,{kind:'custom'}),/categoria/);
});

test('álbum do celular acompanha a entrega, aparece na conversa e permanece privado',()=>{
 const state=seed(),photo={name:'cais.jpg',src:'data:image/jpeg;base64,/9j/2Q=='};
 const phone=prepare(state,{kind:'phone',photos:[photo],content:'Ana\n[foto:cais.jpg]\n>Recebi.'});
 grant(state,phone);
 const item=inventoryView(state,alice)[0],html=itemDetails(item,{state:{journal:[]},characterId:'a'},ui);
 assert.deepEqual(item.photos,[photo]);assert.match(html,/phone-bubble sent/);
 assert.equal((html.match(/data-phone-photo="0"/g)||[]).length,2);
 assert.deepEqual(inventoryView(state,bob),[]);
 assert.throws(()=>prepare(state,{kind:'phone',photos:[{...photo,src:'https://invalid.example/photo.jpg'}]}),/Álbum/);
});

test('consumível antigo volta à mochila e pode ser usado pelo cartão da ficha',()=>{
 const state=seed(),item=grant(state,prepare(state,{kind:'consumable',usesPerUnit:2}));
 item.equipped=true;
 assert.throws(()=>mutateInventory(state,'itemManage',{id:item.id,version:item.version,quantity:3,equipped:true},alice),{status:400});
 const row={master:false,characterId:'a',state:publicState(state,alice)};
 assert.equal(row.state.inventory[0].equipped,false);
 const card=sheetInventory(state.characters[0],row,ui);
 assert.match(card,/Consumir 1 uso/);assert.doesNotMatch(card,/data-act="itemEquip"/);
 mutateInventory(state,'itemUse',{id:item.id,version:item.version,delta:-1},alice);
 assert.equal(inventoryView(state,alice)[0].uses,5);
});

test('mochila espacial valida tamanho, rotação, colisão, sobras e opção sem limite do mestre',()=>{
 const state=seed();
 mutateInventory(state,'itemSave',{name:'Espada Longa',kind:'weapon',size:{w:1,h:3},weight:2},master);
 mutateInventory(state,'itemSave',{name:'Cota de Malha',kind:'armor',size:{w:2,h:3},weight:8},master);
 assert.throws(()=>mutateInventory(state,'itemSave',{name:'Gigante',kind:'gear',size:{w:9,h:1}},master),/Tamanho/);
 const [sword,armor]=state.inventory;
 mutateInventory(state,'itemGrant',{id:sword.id,version:sword.version,characterId:'a',quantity:1},master);
 mutateInventory(state,'itemGrant',{id:armor.id,version:armor.version,characterId:'a',quantity:1},master);
 const [aSword,aArmor]=state.inventory.filter(e=>e.characterId==='a');

 mutateInventory(state,'itemLayout',{characterId:'a',positions:[{id:aSword.id,x:0,y:0,rotated:true},{id:aArmor.id,x:4,y:0,rotated:false}]},alice);
 assert.deepEqual(state.inventory.find(e=>e.id===aSword.id).bagPos,{x:0,y:0,rotated:true});

 assert.throws(()=>mutateInventory(state,'itemLayout',{characterId:'a',positions:[{id:aArmor.id,x:1,y:0,rotated:false}]},alice),/colide|ocupado/);
 assert.throws(()=>mutateInventory(state,'itemLayout',{characterId:'a',positions:[{id:aSword.id,x:0,y:1,rotated:false}]},bob),/própria mochila/);

 const tight=resolveBagLayout([aSword,aArmor,{id:'x1',kind:'armor',size:{w:3,h:3}},{id:'x2',kind:'armor',size:{w:3,h:3}}],{cols:4,rows:4,unlimited:false});
 assert.ok(tight.overflow.length>0);
 const free=resolveBagLayout([aSword,aArmor,{id:'x1',kind:'armor',size:{w:3,h:3}},{id:'x2',kind:'armor',size:{w:3,h:3}}],{cols:4,rows:4,unlimited:true});
 assert.equal(free.overflow.length,0);
 assert.ok(free.rows>4);

 const packed=autoPackBag([aSword,aArmor],defaultBagConfig(state.characters[0],state));
 assert.equal(packed.positions.length,2);
 assert.equal(packed.overflow.length,0);

 assert.throws(()=>mutateInventory(state,'bagGridConfig',{bagGrid:{cols:8,rows:6,unlimited:true}},alice),/Somente o mestre/);
 mutateInventory(state,'bagGridConfig',{bagGrid:{cols:8,rows:6,unlimited:true}},master);
 assert.equal(defaultBagConfig(state.characters[0],state).unlimited,true);

 const forgeUi={...ui,input:(n,l,v)=>'<input name="'+n+'" value="'+(v??'')+'">',area:(n,l,v)=>'<textarea name="'+n+'">'+(v??'')+'</textarea>',select:(n)=>'<select name="'+n+'"></select>',submit:l=>'<button type="submit">'+l+'</button>'};
 const forgeHtml=itemEditor(null,{master:true,state},forgeUi);
 assert.ok(forgeHtml.includes('forge-layout'));
 assert.ok(forgeHtml.includes('data-forge-archetype="weapon"'));
 assert.ok(forgeHtml.includes('data-forge-preview'));
 assert.ok(forgeHtml.includes('grantCharacterId'));
 const bagHtml=sheetInventory(state.characters[0],{master:true,state},ui);
 assert.ok(bagHtml.includes('data-bag-grid'));
 assert.ok(bagHtml.includes('Sem limite'));
 assert.ok(bagHtml.includes('Auto-organizar'));
});

test('celular imersivo protege PIN no servidor, desbloqueia permanentemente, envia mensagem ao vivo e usa relógio global',()=>{
 const state=seed();
 state.worldClock={time:'14:30',day:'Dia 2'};
 mutateInventory(state,'itemSave',{
  name:'Celular da Vítima',kind:'phone',origin:'Marina',
  phone:{
   theme:'cracked',useWorldClock:true,carrier:'Sem serviço',battery:9,locked:true,passcode:'0419',passcodeHint:'Aniversário',
   notifications:[{app:'Mensagens',title:'Desconhecido',text:'Não abra a porta.',time:'14:25'}],
   threads:[{contact:'Elena',subtitle:'Visto hoje',unread:1,messages:[{from:'them',text:'Segredo escondido',time:'14:10'}]}],
   calls:[{contact:'Desconhecido',type:'missed',time:'14:20',voicemail:'Correio secreto'}],
   notes:[{title:'Senhas',body:'Cofre 9912',date:'Dia 1'}]
  }
 },master);
 const catalog=state.inventory[0];
 mutateInventory(state,'itemGrant',{id:catalog.id,version:catalog.version,characterId:'a',quantity:1},master);
 const copy=state.inventory.find(e=>e.characterId==='a');

 // Enquanto bloqueado, jogador não recebe passcode nem conteúdo interno!
 const lockedView=inventoryView(state,alice)[0];
 assert.equal(lockedView.phone.locked,true);
 assert.equal(lockedView.phone.passcode,undefined);
 assert.equal(lockedView.phone.hasPasscode,true);
 assert.equal(lockedView.phone.threads.length,0);
 assert.equal(lockedView.phone.calls.length,0);
 assert.equal(lockedView.phone.notes.length,0);
 assert.ok(!JSON.stringify(lockedView).includes('0419'));
 assert.ok(!JSON.stringify(lockedView).includes('Segredo escondido'));

 // PIN incorreto falha; PIN correto desbloqueia permanentemente
 assert.throws(()=>mutateInventory(state,'phoneUnlock',{id:copy.id,version:copy.version,code:'0000'},alice),/Senha incorreta/);
 assert.throws(()=>mutateInventory(state,'phoneUnlock',{id:copy.id,version:copy.version,code:'0419'},bob),/próprio|seu inventário/);
 mutateInventory(state,'phoneUnlock',{id:copy.id,version:copy.version,code:'0419'},alice);
 const unlockedView=inventoryView(state,alice)[0];
 assert.equal(unlockedView.phone.locked,false);
 assert.equal(unlockedView.phone.passcode,undefined);
 assert.equal(unlockedView.phone.threads[0].messages[0].text,'Segredo escondido');

 // Mestre envia mensagem ao vivo usando horário global da campanha automaticamente
 const latestCopy=state.inventory.find(e=>e.id===copy.id);
 mutateInventory(state,'phoneLiveMessage',{id:latestCopy.id,version:latestCopy.version,contact:'Chefe',text:'Venha ao escritório agora.'},master);
 const afterLive=inventoryView(state,alice)[0];
 assert.equal(afterLive.phone.threads[0].contact,'Chefe');
 assert.equal(afterLive.phone.threads[0].messages[0].time,'14:30');
 assert.equal(state.phoneAlerts.length,1);
 assert.equal(state.phoneAlerts[0].characterId,'a');
 assert.equal(state.phoneAlerts[0].time,'14:30');

 // Renderização imersiva exibe chassi, horário global, apps e correio de voz
 const html=itemDetails(afterLive,{master:false,characterId:'a',state},ui);
 assert.ok(html.includes('phone-chassis phone-theme-cracked'));
 assert.ok(html.includes('14:30'));
 assert.ok(html.includes('Chefe'));
 assert.ok(html.includes('Correio secreto'));
 assert.ok(html.includes('Cofre 9912'));
});

test('jogador envia mensagens, adiciona fotos, edita notas e faz ligações que o mestre atende ou recusa',()=>{
 const state=seed();
 state.worldClock={time:'18:45',day:'Dia 3'};
 mutateInventory(state,'itemSave',{name:'Celular de Alice',kind:'phone',phone:{theme:'dark',useWorldClock:true,locked:false}},master);
 const catalog=state.inventory[0];
 mutateInventory(state,'itemGrant',{id:catalog.id,version:catalog.version,characterId:'a',quantity:1},master);
 let copy=()=>state.inventory.find(e=>e.characterId==='a');

 // Outro jogador (bob) não pode mexer no celular de Alice
 assert.throws(()=>mutateInventory(state,'phonePlayerMessage',{id:copy().id,version:copy().version,contact:'Mãe',text:'Oi'},bob),/seu inventário/);

 // Alice envia mensagem -> salva na conversa com horário global e gera alerta para o mestre
 mutateInventory(state,'phonePlayerMessage',{id:copy().id,version:copy().version,contact:'Mãe',text:'Estou chegando!'},alice);
 assert.equal(copy().phone.threads[0].contact,'Mãe');
 assert.equal(copy().phone.threads[0].messages[0].from,'me');
 assert.equal(copy().phone.threads[0].messages[0].time,'18:45');
 assert.equal(state.phoneAlerts.at(-1).direction,'to-gm');

 // Alice adiciona e remove foto
 const jpg='data:image/jpeg;base64,/9j/2Q==';
 mutateInventory(state,'phonePhotoAdd',{id:copy().id,version:copy().version,photo:{name:'pista.jpg',src:jpg,caption:'Placa'}},alice);
 assert.equal(copy().photos.length,1);
 assert.equal(copy().photos[0].caption,'Placa');
 mutateInventory(state,'phonePhotoDelete',{id:copy().id,version:copy().version,name:'pista.jpg'},alice);
 assert.equal(copy().photos.length,0);

 // Alice cria, edita e remove nota
 mutateInventory(state,'phoneNoteSave',{id:copy().id,version:copy().version,index:-1,title:'Endereços',body:'Rua 7'},alice);
 assert.equal(copy().phone.notes.length,1);
 mutateInventory(state,'phoneNoteSave',{id:copy().id,version:copy().version,index:0,title:'Endereços',body:'Rua 7, nº 42'},alice);
 assert.equal(copy().phone.notes[0].body,'Rua 7, nº 42');
 mutateInventory(state,'phoneNoteDelete',{id:copy().id,version:copy().version,index:0},alice);
 assert.equal(copy().phone.notes.length,0);

 // Alice liga para Mãe -> toca para o mestre -> jogador não pode atender -> mestre atende -> Alice desliga
 mutateInventory(state,'phoneCallStart',{id:copy().id,contact:'Mãe'},alice);
 const call1=state.activePhoneCalls[0];
 assert.equal(call1.status,'ringing');
 assert.equal(call1.contact,'Mãe');
 assert.throws(()=>mutateInventory(state,'phoneCallRespond',{id:copy().id,callId:call1.id,decision:'answer'},alice),/Somente o mestre/);
 mutateInventory(state,'phoneCallRespond',{id:copy().id,callId:call1.id,decision:'answer'},master);
 assert.equal(state.activePhoneCalls[0].status,'connected');
 mutateInventory(state,'phoneCallRespond',{id:copy().id,callId:call1.id,decision:'end'},alice);
 assert.equal(copy().phone.calls[0].contact,'Mãe');
 assert.equal(copy().phone.calls[0].type,'outgoing');

 // Alice liga para Chefe -> mestre recusa com caixa postal -> fica salvo no histórico
 mutateInventory(state,'phoneCallStart',{id:copy().id,contact:'Chefe'},alice);
 const call2=state.activePhoneCalls.find(c=>c.contact==='Chefe');
 mutateInventory(state,'phoneCallRespond',{id:copy().id,callId:call2.id,decision:'decline',voicemail:'Deixe seu recado após o sinal.'},master);
 assert.equal(copy().phone.calls[0].contact,'Chefe');
 assert.equal(copy().phone.calls[0].voicemail,'Deixe seu recado após o sinal.');
});

test('mestre pode remover item de um único inventário (scope: single) preservando catálogo e outras mochilas',()=>{
 const state=seed();
 mutateInventory(state,'itemSave',{name:'Poção de cura',kind:'consumable',usesPerUnit:1},master);
 const catalog=state.inventory[0];
 mutateInventory(state,'itemGrant',{id:catalog.id,version:catalog.version,characterId:'a',quantity:2},master);
 mutateInventory(state,'itemGrant',{id:catalog.id,version:catalog.version,characterId:'b',quantity:1},master);
 const copyA=state.inventory.find(e=>e.characterId==='a');
 const copyB=state.inventory.find(e=>e.characterId==='b');
 assert.ok(copyA&&copyB);

 // Mestre vê o botão "Remover desta mochila" na cópia de personagem, mas não no item de catálogo
 const ui={esc:s=>String(s??''),button:(l,act,cls='',extra='',id='')=>`<button data-act="${act}" data-id="${id}">${l}</button>`};
 const detailCopy=itemDetails(copyA,{master:true,state},ui);
 assert.ok(detailCopy.includes('Remover desta mochila'));
 assert.ok(detailCopy.includes('data-act="itemRemoveSingle"'));
 const detailCatalog=itemDetails(catalog,{master:true,state},ui);
 assert.ok(!detailCatalog.includes('data-act="itemRemoveSingle"'));

 // Remover apenas da mochila de Alice mantém catálogo e mochila de Bob intactos
 mutateInventory(state,'itemDelete',{id:copyA.id,version:copyA.version,scope:'single'},master);
 assert.equal(state.inventory.some(e=>e.id===copyA.id),false);
 assert.equal(state.inventory.some(e=>e.id===catalog.id),true);
 assert.equal(state.inventory.some(e=>e.id===copyB.id),true);
});
