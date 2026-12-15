import {removeSessionMaterial} from './scene-model.mjs';
import {journalView} from './journal-model.mjs';
const fail=(status,message)=>{throw Object.assign(new Error(message),{status});};
const clean=(v,max)=>typeof v==='string'?v.trim().slice(0,max):'';
import {inventoryKinds as itemKinds,readingKinds,canEquipKind} from './model.mjs';
import {defaultBagConfig,validateBagConfig,itemSize,canPlaceInGrid} from './inventory-bag-model.mjs';
export {itemKinds};

const owned=(state,item,access)=>!access.guest&&access.memberId&&(state.characters||[]).some(c=>c.id===item.characterId&&!c.hidden&&c.ownerId===access.memberId);
// A stack shares its charge pool. Old consumables have one use per unit.
export function chargeFields(item,quantity=item.quantity??1){
 if(item.kind!=='consumable')return {};
 const usesPerUnit=item.usesPerUnit??1,capacity=quantity*usesPerUnit;
 const oldQuantity=item.quantity??1,remaining=item.uses??oldQuantity*usesPerUnit;
 return {usesPerUnit,uses:Math.min(capacity,remaining+Math.max(0,quantity-oldQuantity)*usesPerUnit)};
}
export function recordItemDelivery(state,character,items,context){
 if(!character?.ownerId||!items.length)return;
 (state.investigationReceipts??=[]).push({id:crypto.randomUUID(),memberId:character.ownerId,characterId:character.id,...context,
  items:items.map(({id,name,kind,quantity,accent,portrait})=>({itemId:id,name,kind,quantity,accent,portrait:portrait||''}))});
}
function removeCatalogReferences(state,id){
 removeSessionMaterial(state,'item',id);
 for(const scene of [state,...(state.sceneLibrary?.scenes||[])]){
  for(const point of scene.table?.exploration||[]){
   const rules=point.rules;
   if(rules?.rewards)rules.rewards=rules.rewards.filter(r=>r.itemId!==id);
   if(rules?.itemId===id)rules.itemId='';
  }
 }
}
function publicPhoneItem(e){
 if(e.kind!=='phone'||!e.phone)return e;
 const {passcode,...safe}=e.phone;
 if(safe.locked){
  return {...e,content:'',photos:[],phone:{...safe,hasPasscode:Boolean(passcode),threads:[],calls:[],notes:[]}};
 }
 return {...e,phone:{...safe,hasPasscode:Boolean(passcode)}};
}
export function inventoryView(state,access){if(access.master)return structuredClone(state.inventory||[]).map(e=>({...e,equipped:canEquipKind(e.kind)&&!!e.equipped,...chargeFields(e)}));const readable=new Set(journalView(state,access).map(e=>e.id));return (state.inventory||[]).filter(e=>owned(state,e,access)).map(e=>{const {gmNotes,sourceId,...safe}=e;return publicPhoneItem({...safe,equipped:canEquipKind(e.kind)&&!!e.equipped,...chargeFields(e),journalId:readable.has(e.journalId)?e.journalId:''});});}
const actions=new Set(['itemSave','itemGrant','itemDelete','itemManage','itemUse','itemTrack','phoneUnlock','phoneLiveMessage','phonePlayerMessage','phonePhotoAdd','phonePhotoDelete','phoneNoteSave','phoneNoteDelete','phoneCallStart','phoneCallRespond','itemLayout','bagGridConfig']);
const numeric=(value,label,max,integer=false)=>{const n=Number(value);if(!Number.isFinite(n)||n<0||n>max||integer&&!Number.isInteger(n))fail(400,label+' inválido.');return n;};
function legacyThreads(content=''){
 const chats=new Map();
 for(const block of String(content||'').split(/\r?\n\s*\r?\n/).filter(Boolean)){
  const [first,...lines]=block.split(/\r?\n/),contact=lines.length?clean(first,60):'Mensagens';
  if(!chats.has(contact))chats.set(contact,{id:crypto.randomUUID(),contact,subtitle:'',unread:0,messages:[]});
  const thread=chats.get(contact);
  for(const line of lines.length?lines:[first]){
   const out=line.startsWith('>'),raw=(out?line.slice(1):line).trim();
   const photo=/^\[foto:(.+)\]$/.exec(raw);
   const deleted=raw==='[apagada]';
   if(raw)thread.messages.push({from:out?'me':'them',text:deleted||photo?'':clean(raw,1000),time:'',...(deleted?{deleted:true}:{}),...(photo?{photo:clean(photo[1],255)}:{})});
  }
 }
 return [...chats.values()].slice(0,20);
}
function phoneBase(old){
 if(old?.phone)return structuredClone(old.phone);
 return normalizePhone({theme:'dark',useWorldClock:true,carrier:'4G',battery:84,locked:false,threads:legacyThreads(old?.content||''),calls:[],notes:[],notifications:[]});
}
function normalizePhone(raw,oldPhone){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return oldPhone;
 const theme=['dark','light','cracked','retro'].includes(raw.theme)?raw.theme:'dark';
 const useWorldClock=raw.useWorldClock!==false&&!clean(raw.time,16)?true:raw.useWorldClock===true;
 const time=clean(raw.time,16);
 const carrier=clean(raw.carrier,24)||'4G';
 const battery=numeric(raw.battery??84,'Bateria',100,true);
 const wallpaper=typeof raw.wallpaper==='string'&&/^#[0-9a-f]{6}$/i.test(raw.wallpaper)?raw.wallpaper.toLowerCase():'#1e293b';
 const locked=raw.locked===true;
 const passcode=clean(raw.passcode!==undefined?raw.passcode:(oldPhone?.passcode||''),16);
 if(locked&&!passcode)fail(400,'Informe uma senha/PIN para bloquear o celular.');
 const passcodeHint=clean(raw.passcodeHint,100);
 const notifications=(Array.isArray(raw.notifications)?raw.notifications:[]).slice(0,6).map(n=>({
  app:clean(n?.app,24)||'Mensagens',title:clean(n?.title,60),text:clean(n?.text,160),time:clean(n?.time,16)
 })).filter(n=>n.title||n.text);
 const threads=(Array.isArray(raw.threads)?raw.threads:[]).slice(0,20).map(t=>{
  const contact=clean(t?.contact,60);if(!contact)return null;
  const messages=(Array.isArray(t?.messages)?t.messages:[]).slice(0,60).map(m=>({
   from:['them','me','system'].includes(m?.from)?m.from:'them',
   text:clean(m?.text,1000),time:clean(m?.time,16),
   ...(m?.deleted===true?{deleted:true}:{}),
   ...(clean(m?.photo,255)?{photo:clean(m.photo,255)}:{})
  })).filter(m=>m.text||m.deleted||m.photo);
  return {id:clean(t?.id,60)||crypto.randomUUID(),contact,subtitle:clean(t?.subtitle,60),unread:numeric(t?.unread??0,'Não lidas',99,true),messages};
 }).filter(Boolean);
 const calls=(Array.isArray(raw.calls)?raw.calls:[]).slice(0,25).map(c=>{
  const contact=clean(c?.contact,60);if(!contact)return null;
  const type=['missed','incoming','outgoing'].includes(c?.type)?c.type:'missed';
  return {contact,type,time:clean(c?.time,20),duration:clean(c?.duration,20),voicemail:clean(c?.voicemail,600)};
 }).filter(Boolean);
 const notes=(Array.isArray(raw.notes)?raw.notes:[]).slice(0,15).map(n=>({
  title:clean(n?.title,80)||'Nota',body:clean(n?.body,2000),date:clean(n?.date,24)
 })).filter(n=>n.title||n.body);
 return {theme,useWorldClock,time,carrier,battery,wallpaper,locked,passcode,passcodeHint,notifications,threads,calls,notes};
}
function normalizeItemTrack(raw){
 if(!raw||raw.enabled===false)return undefined;
 if(typeof raw!=='object'||Array.isArray(raw))fail(400,'Trilha do item inválida.');
 const label=clean(raw.label,60);if(!label)fail(400,'Informe o nome da trilha do item.');
 const max=numeric(raw.max,'Máximo da trilha',20,true);if(max<1)fail(400,'A trilha do item deve ter de 1 a 20 caixas.');
 const value=numeric(raw.value??0,'Valor da trilha',max,true);
 const style=['dots','squares','hearts','shields'].includes(raw.style)?raw.style:'dots';
 return {label,value,max,style};
}
const playerPhoneActions=new Set(['phoneUnlock','phonePlayerMessage','phonePhotoAdd','phonePhotoDelete','phoneNoteSave','phoneNoteDelete','phoneCallStart','phoneCallRespond']);
export function mutateInventory(state,action,data={},access={}){
 if(!actions.has(action))return false;
 const entries=state.inventory||[],old=entries.find(e=>e.id===data.id);
 if(!['itemManage','itemDelete','itemUse','itemTrack','itemLayout'].includes(action)&&!playerPhoneActions.has(action)&&!access.master)fail(403,'Somente o mestre prepara, entrega e remove itens.');
 if((['itemManage','itemDelete','itemUse','itemTrack'].includes(action)||playerPhoneActions.has(action))&&!access.master&&(!old||!owned(state,old,access)))fail(403,'Você pode gerenciar apenas seu inventário.');
 if(action==='bagGridConfig'){
  const config=validateBagConfig(data.bagGrid);
  if(!config)fail(400,'Configuração de mochila inválida.');
  if(data.characterId){
   const character=(state.characters||[]).find(c=>c.id===data.characterId);
   if(!character)fail(404,'Personagem indisponível.');
   character.bagGrid=config;
  }else{
   state.bagGrid=config;
  }
  return true;
 }
 if(action==='itemLayout'){
  const characterId=clean(data.characterId,100);
  const character=(state.characters||[]).find(c=>c.id===characterId);
  if(!character)fail(404,'Personagem indisponível.');
  if(!access.master&&(character.hidden||!access.memberId||character.ownerId!==access.memberId))fail(403,'Você pode organizar apenas a própria mochila.');
  if(!Array.isArray(data.positions)||!data.positions.length||data.positions.length>200)fail(400,'Posições da mochila inválidas.');
  const config=defaultBagConfig(character,state);
  const updates=new Map();
  for(const pos of data.positions){
   const id=clean(pos?.id,100);
   if(!id||updates.has(id))fail(400,'Item inválido ou duplicado na organização.');
   const target=entries.find(e=>e.id===id&&e.characterId===characterId);
   if(!target)fail(404,'Item indisponível nesta mochila.');
   if(pos.clear===true){updates.set(id,null);continue;}
   const x=Number(pos.x),y=Number(pos.y),rotated=Boolean(pos.rotated);
   if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x>=config.cols||(!config.unlimited&&y>=config.rows)||y>96)fail(400,'Coordenada fora da mochila.');
   updates.set(id,{x,y,rotated});
  }
  const occupied=new Map();
  const nextEntries=entries.map(e=>{
   if(!updates.has(e.id))return e;
   const nextPos=updates.get(e.id);
   if(nextPos===null){const {bagPos,...rest}=e;return {...rest,version:e.version+1};}
   return {...e,bagPos:nextPos,version:e.version+1};
  });
  for(const e of nextEntries){
   if(e.characterId!==characterId||e.equipped||!e.bagPos)continue;
   if(!updates.has(e.id))continue;
   const base=itemSize(e),w=e.bagPos.rotated?base.h:base.w,h=e.bagPos.rotated?base.w:base.h;
   if(!canPlaceInGrid(occupied,config.cols,config.rows,e.bagPos.x,e.bagPos.y,w,h,config.unlimited))fail(409,'O espaço escolhido está ocupado ou fora dos limites da mochila.');
   for(let dy=0;dy<h;dy++)for(let dx=0;dx<w;dx++)occupied.set((e.bagPos.x+dx)+','+(e.bagPos.y+dy),e.id);
  }
  // Check collisions against untouched placed items in the same backpack
  for(const e of nextEntries){
   if(e.characterId!==characterId||e.equipped||!e.bagPos||updates.has(e.id))continue;
   const base=itemSize(e),w=e.bagPos.rotated?base.h:base.w,h=e.bagPos.rotated?base.w:base.h;
   for(let dy=0;dy<h;dy++)for(let dx=0;dx<w;dx++){
    if(occupied.has((e.bagPos.x+dx)+','+(e.bagPos.y+dy)))fail(409,'O espaço escolhido colide com outro item na mochila.');
   }
  }
  commitInventory(state,nextEntries);return true;
 }
 if(action==='phoneCallRespond'){
  const calls=Array.isArray(state.activePhoneCalls)?[...state.activePhoneCalls]:[];
  const call=calls.find(c=>c.id===data.callId);
  if(!call)fail(404,'Chamada indisponível ou já encerrada.');
  const targetItem=entries.find(e=>e.id===call.itemId);
  if(!access.master&&(!targetItem||!owned(state,targetItem,access)))fail(403,'Você só pode encerrar suas próprias chamadas.');
  const decision=data.decision;
  if(!['answer','decline','end'].includes(decision))fail(400,'Ação de chamada inválida.');
  if(['answer','decline'].includes(decision)&&!access.master)fail(403,'Somente o mestre pode atender ou recusar chamadas.');
  const now=Date.now();
  if(decision==='answer'){
   if(call.status!=='ringing')fail(409,'Esta chamada não está mais tocando.');
   call.status='connected';call.answeredAt=now;
  }else{
   const wasConnected=call.status==='connected';
   call.status=decision==='decline'?'declined':'ended';
   call.endedAt=now;
   const voicemail=decision==='decline'?clean(data.voicemail,600):'';
   if(voicemail)call.voicemail=voicemail;
   if(targetItem&&targetItem.kind==='phone'){
    const base=phoneBase(targetItem);
    const secs=wasConnected&&call.answeredAt?Math.max(1,Math.round((now-call.answeredAt)/1000)):0;
    const duration=secs?Math.floor(secs/60)+':'+String(secs%60).padStart(2,'0'):(decision==='decline'?'Recusada':'Não atendida');
    base.calls=[{contact:call.contact,type:'outgoing',time:call.time||'',duration,voicemail},...(base.calls||[])].slice(0,25);
    commitInventory(state,entries.map(e=>e===targetItem?{...e,phone:base,version:e.version+1}:e));
   }
  }
  state.activePhoneCalls=calls.filter(c=>c&&(c.status==='ringing'||c.status==='connected'||now-(c.endedAt||c.startedAt)<20_000)).slice(-10);
  return true;
 }
 if(data.id&&!old)fail(404,'Item indisponível.');
 if(old&&action!=='phoneCallStart'&&old.version!==data.version)fail(409,'Este item mudou. Abra novamente antes de salvar.');
 let next;
 if(action==='itemSave'){
  if(data.portrait!==undefined&&data.portrait!=='')fail(400,'Envie a imagem do item pelo campo de arquivo. URLs não são aceitas.');
  if(data.removePortrait!==undefined&&typeof data.removePortrait!=='boolean')fail(400,'Opção de retrato inválida.');
  if(data.accent!==undefined&&(typeof data.accent!=='string'||!/^#[0-9a-f]{6}$/i.test(data.accent)))fail(400,'Escolha uma cor de destaque válida.');
  const name=clean(data.name,120),kind=data.kind||'gear';if(!name||!Object.hasOwn(itemKinds,kind))fail(400,'Informe nome e categoria válidos.');
  const journalId=clean(data.journalId,100);if(journalId&&!state.journal?.some(e=>e.id===journalId))fail(400,'Documento do diário indisponível.');
  let size=old?.size;
  if(data.size!==undefined){
   const sw=Number(data.size?.w),sh=Number(data.size?.h);
   if(!Number.isInteger(sw)||sw<1||sw>4||!Number.isInteger(sh)||sh<1||sh>4)fail(400,'Tamanho do item na mochila inválido.');
   size={w:sw,h:sh};
  }
  const entry={id:old?.id||crypto.randomUUID(),version:(old?.version||0)+1,characterId:old?.characterId||null,...(old?.sourceId?{sourceId:old.sourceId}:{}),...(size?{size}:{}),...(old?.bagPos?{bagPos:old.bagPos}:{}),name,kind,accent:data.accent?.toLowerCase()||old?.accent||'#dfbb73',portrait:data.removePortrait?'':old?.portrait||'',description:clean(data.description,8000),properties:clean(data.properties,4000),gmNotes:clean(data.gmNotes,8000),rarity:clean(data.rarity,80),weight:numeric(data.weight??0,'Peso',1000000),value:clean(data.value,120),journalId,quantity:old?.quantity??1,equipped:canEquipKind(kind)&&!!old?.equipped,notes:old?.notes||''};
  const nextTrack=data.track!==undefined?normalizeItemTrack(data.track):old?.track;
  if(nextTrack)entry.track=nextTrack;
  if(Object.hasOwn(readingKinds,kind)||kind==='custom'){
   const content=data.content??old?.content??'';
   if(typeof content!=='string'||content.length>24000)fail(400,'O conteúdo deve ter até 24.000 caracteres.');
   if(kind==='phone'){
    const photos=data.photos??old?.photos??[];
    if(!Array.isArray(photos)||photos.length>8||photos.some(p=>!p||typeof p.name!=='string'||!p.name.trim()||p.name.length>255||typeof p.src!=='string'||p.src.length>150000||!/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(p.src))||new Set(photos.map(p=>p.name)).size!==photos.length)fail(400,'Álbum de fotos inválido.');
    if(photos.length)entry.photos=photos.map(({name,src,caption})=>({name,src,...(clean(caption,120)?{caption:clean(caption,120)}:{})}));
    const phoneData=data.phone!==undefined?normalizePhone(data.phone,old?.phone):old?.phone;
    if(phoneData)entry.phone=phoneData;
   }
   entry.content=content.trim();
   entry.origin=clean(data.origin??old?.origin,160);
   if(kind==='custom'){
    entry.categoryName=clean(data.categoryName??old?.categoryName,60);
    if(!entry.categoryName)fail(400,'Informe o nome da categoria personalizada.');
   }
  }
  if(kind==='consumable'){
   entry.usesPerUnit=numeric(data.usesPerUnit??old?.usesPerUnit??1,'Usos por unidade',9999,true);
   if(!entry.usesPerUnit)fail(400,'Informe pelo menos um uso por unidade.');
   const spent=old?.characterId&&old.kind==='consumable'?old.quantity*(old.usesPerUnit??1)-chargeFields(old).uses:0;
   entry.uses=Math.max(0,entry.quantity*entry.usesPerUnit-spent);
  }
  next=old?entries.map(e=>e===old?entry:e):[...entries,entry];
 }else if(action==='itemGrant'){
  if(!old||old.characterId)fail(400,'Selecione um item do catálogo.');
  if(!state.characters?.some(c=>c.id===data.characterId))fail(400,'Selecione uma ficha da campanha.');
  const quantity=numeric(data.quantity??1,'Quantidade',999999,true);if(!quantity)fail(400,'Entregue pelo menos uma unidade.');
  const copy=structuredClone(old);delete copy.bagPos;
  next=[...entries,{...copy,id:crypto.randomUUID(),sourceId:old.id,...chargeFields(old,quantity),version:1,characterId:data.characterId,quantity,equipped:false,notes:''}];
 }else if(action==='itemDelete'){
  if(!old)fail(404,'Item indisponível.');
  const singleOnly=access.master&&data.scope==='single'&&Boolean(old.characterId);
  const source=old.sourceId||old.id;
  next=access.master&&!singleOnly?entries.filter(e=>e.id!==source&&e.sourceId!==source):entries.filter(e=>e!==old);
  if(access.master&&!singleOnly)removeCatalogReferences(state,source);
  if(state.investigationReceipts){
   const removed=new Set(entries.filter(e=>!next.includes(e)).map(e=>e.id));
   state.investigationReceipts=state.investigationReceipts.map(r=>({...r,items:r.items.filter(i=>!removed.has(i.itemId))})).filter(r=>r.items.length);
  }
 }else if(action==='itemUse'){
  if(!old?.characterId||old.kind!=='consumable'||![1,-1].includes(data.delta))fail(400,'Escolha um consumível e uma alteração de um uso.');
  const {uses,usesPerUnit}=chargeFields(old),remaining=uses+data.delta;
  if(remaining<0||remaining>old.quantity*usesPerUnit)fail(409,'A barra de usos já atingiu o limite.');
  next=entries.map(e=>e===old?{...e,usesPerUnit,uses:remaining,version:e.version+1}:e);
 }else if(action==='itemTrack'){
  if(!old?.track)fail(400,'Este item não possui trilha.');
  const raw=data.value!==undefined?Number(data.value):old.track.value+(Number(data.delta)||0);
  if(!Number.isInteger(raw)||raw<0||raw>old.track.max)fail(400,'Valor fora dos limites da trilha.');
  next=entries.map(e=>e===old?{...e,track:{...e.track,value:raw},version:e.version+1}:e);
 }else if(action==='phoneUnlock'){
  if(old?.kind!=='phone'||!old.phone?.locked)fail(400,'Este celular não está bloqueado.');
  const attempt=clean(data.code,16).toLowerCase();
  if(!attempt||attempt!==String(old.phone.passcode||'').toLowerCase())fail(400,'Senha incorreta. Tente novamente.');
  next=entries.map(e=>e===old?{...e,phone:{...e.phone,locked:false},version:e.version+1}:e);
 }else if(action==='phoneLiveMessage'){
  if(old?.kind!=='phone')fail(400,'Selecione um item de celular.');
  const contact=clean(data.contact,60),text=clean(data.text,1000);
  if(!contact||!text)fail(400,'Informe o remetente e o texto da mensagem.');
  const from=['them','me','system'].includes(data.from)?data.from:'them';
  const time=clean(data.time,16)||clean(state.worldClock?.time,16)||'';
  const base=phoneBase(old);
  const msg={from,text,time};
  const idx=base.threads.findIndex(t=>t.contact.toLowerCase()===contact.toLowerCase());
  if(idx>=0){
   const [thread]=base.threads.splice(idx,1);
   thread.messages=[...thread.messages.slice(-59),msg];
   if(from==='them')thread.unread=Math.min(99,(thread.unread||0)+1);
   base.threads.unshift(thread);
  }else{
   base.threads=[{id:crypto.randomUUID(),contact,subtitle:'',unread:from==='them'?1:0,messages:[msg]},...base.threads.slice(0,19)];
  }
  if(from==='them'){
   base.notifications=[{app:'Mensagens',title:contact,text:text.slice(0,140),time},...(base.notifications||[])].slice(0,6);
  }
  if(old.characterId&&from==='them'){
   state.phoneAlerts=[...(state.phoneAlerts||[]).slice(-19),{id:crypto.randomUUID(),direction:'to-player',characterId:old.characterId,itemId:old.id,itemName:old.name,contact,text:text.slice(0,140),time,at:Date.now()}];
  }
  next=entries.map(e=>e===old?{...e,phone:base,version:e.version+1}:e);
 }else if(action==='phonePlayerMessage'){
  if(old?.kind!=='phone')fail(400,'Selecione um celular.');
  if(old.phone?.locked&&!access.master)fail(403,'Desbloqueie o celular antes de enviar mensagens.');
  const contact=clean(data.contact,60),text=clean(data.text,1000);
  if(!contact||!text)fail(400,'Informe o contato e a mensagem.');
  const time=clean(state.worldClock?.time,16)||clean(old.phone?.time,16)||'';
  const base=phoneBase(old);
  const msg={from:'me',text,time};
  const idx=base.threads.findIndex(t=>t.contact.toLowerCase()===contact.toLowerCase());
  if(idx>=0){
   const [thread]=base.threads.splice(idx,1);
   thread.messages=[...thread.messages.slice(-59),msg];
   thread.unread=0;
   base.threads.unshift(thread);
  }else{
   base.threads=[{id:crypto.randomUUID(),contact,subtitle:'',unread:0,messages:[msg]},...base.threads.slice(0,19)];
  }
  const senderChar=(state.characters||[]).find(c=>c.id===old.characterId);
  state.phoneAlerts=[...(state.phoneAlerts||[]).slice(-19),{id:crypto.randomUUID(),direction:'to-gm',characterId:old.characterId||'',characterName:senderChar?.name||'Jogador',itemId:old.id,itemName:old.name,contact,text:text.slice(0,140),time,at:Date.now()}];
  next=entries.map(e=>e===old?{...e,phone:base,version:e.version+1}:e);
 }else if(action==='phonePhotoAdd'){
  if(old?.kind!=='phone')fail(400,'Selecione um celular.');
  if(old.phone?.locked&&!access.master)fail(403,'Desbloqueie o celular antes de adicionar fotos.');
  const photo=data.photo;
  if(!photo||typeof photo.name!=='string'||!photo.name.trim()||photo.name.length>255||typeof photo.src!=='string'||photo.src.length>150000||!/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(photo.src))fail(400,'Foto inválida.');
  const existing=Array.isArray(old.photos)?[...old.photos]:[];
  if(existing.length>=8)fail(409,'A galeria do celular suporta até 8 fotos.');
  let name=clean(photo.name,120)||'foto.jpg';
  if(existing.some(p=>p.name===name))name=name.replace(/(\.[^.]+)?$/,'-'+(existing.length+1)+'$1');
  const caption=clean(photo.caption,120);
  existing.push({name,src:photo.src,...(caption?{caption}:{})});
  next=entries.map(e=>e===old?{...e,photos:existing,version:e.version+1}:e);
 }else if(action==='phonePhotoDelete'){
  if(old?.kind!=='phone')fail(400,'Selecione um celular.');
  if(old.phone?.locked&&!access.master)fail(403,'Desbloqueie o celular antes de remover fotos.');
  const name=clean(data.name,255);
  const existing=Array.isArray(old.photos)?old.photos:[];
  if(!existing.some(p=>p.name===name))fail(404,'Foto indisponível.');
  next=entries.map(e=>e===old?{...e,photos:existing.filter(p=>p.name!==name),version:e.version+1}:e);
 }else if(action==='phoneNoteSave'){
  if(old?.kind!=='phone')fail(400,'Selecione um celular.');
  if(old.phone?.locked&&!access.master)fail(403,'Desbloqueie o celular antes de editar notas.');
  const title=clean(data.title,80)||'Nota',body=clean(data.body,2000);
  if(!body&&!clean(data.title,80))fail(400,'Escreva um título ou texto para a nota.');
  const base=phoneBase(old);
  const date=clean(data.date,24)||clean(state.worldClock?.day,24)||clean(state.worldClock?.time,16)||'';
  const notes=Array.isArray(base.notes)?[...base.notes]:[];
  const idx=Number.isInteger(data.index)&&data.index>=0&&data.index<notes.length?data.index:-1;
  if(idx>=0)notes[idx]={title,body,date:notes[idx].date||date};
  else{
   if(notes.length>=15)fail(409,'Limite de 15 notas no celular atingido.');
   notes.unshift({title,body,date});
  }
  base.notes=notes;
  next=entries.map(e=>e===old?{...e,phone:base,version:e.version+1}:e);
 }else if(action==='phoneNoteDelete'){
  if(old?.kind!=='phone')fail(400,'Selecione um celular.');
  if(old.phone?.locked&&!access.master)fail(403,'Desbloqueie o celular antes de remover notas.');
  const base=old.phone?structuredClone(old.phone):null;
  const notes=Array.isArray(base?.notes)?base.notes:[];
  if(!Number.isInteger(data.index)||data.index<0||data.index>=notes.length)fail(404,'Nota indisponível.');
  base.notes=notes.filter((_,i)=>i!==data.index);
  next=entries.map(e=>e===old?{...e,phone:base,version:e.version+1}:e);
 }else if(action==='phoneCallStart'){
  if(old?.kind!=='phone')fail(400,'Selecione um celular.');
  if(old.phone?.locked&&!access.master)fail(403,'Desbloqueie o celular antes de fazer ligações.');
  const contact=clean(data.contact,60);
  if(!contact)fail(400,'Informe para quem deseja ligar.');
  const now=Date.now();
  const active=(Array.isArray(state.activePhoneCalls)?state.activePhoneCalls:[]).filter(c=>c&&(c.status==='ringing'||c.status==='connected')&&now-c.startedAt<300_000&&c.itemId!==old.id);
  const callerChar=(state.characters||[]).find(c=>c.id===old.characterId);
  const time=clean(state.worldClock?.time,16)||clean(old.phone?.time,16)||'';
  active.push({id:crypto.randomUUID(),itemId:old.id,itemName:old.name,characterId:old.characterId||'',characterName:callerChar?.name||'Jogador',contact,status:'ringing',startedAt:now,time});
  state.activePhoneCalls=active.slice(-10);
  return true;
 }else{
  if(!old?.characterId)fail(400,'Selecione um item de inventário.');
  if(typeof data.equipped!=='boolean')fail(400,'Estado de equipamento inválido.');
  if(data.equipped&&!canEquipKind(old.kind))fail(400,'Somente equipamentos, armas e armaduras podem ser equipados.');
  const quantity=numeric(data.quantity,'Quantidade',999999,true);if(data.equipped&&!quantity)fail(400,'Um item sem unidades não pode ser equipado.');
  next=entries.map(e=>e===old?{...e,version:e.version+1,...chargeFields(e,quantity),quantity,equipped:data.equipped,notes:clean(data.notes,4000)}:e);
 }
 commitInventory(state,next);return true;
}

export {publicItemToken} from './loot-data.mjs';
export function commitInventory(state,entries){
 if(entries.length>1000||new TextEncoder().encode(JSON.stringify(entries)).length>512*1024)fail(413,'O inventário suporta até 1000 itens e 512 KB por campanha.');
 state.inventory=entries;
}
