import {narrationStyle} from './narration-style.mjs';
const fail=(status,message)=>{throw Object.assign(new Error(message),{status});};

export function narrationView(state,access){
 const messages=state.narrations||[];
 if(access.master)return structuredClone(messages);
 if(access.guest||!access.memberId)return [];
 return messages.filter(message=>!message.readAt&&message.memberId===access.memberId&&state.characters.some(c=>c.id===message.characterId&&!c.hidden&&c.ownerId===access.memberId))
  .map(({memberId,...message})=>message);
}

function dispatchNarration(state,characterId,title,body,style){
 const character=state.characters.find(c=>c.id===characterId&&!c.hidden&&c.ownerId);
 if(!character)fail(400,'Escolha um personagem controlado por um jogador.');
 const messages=state.narrations||[];
 // Keep unread narration until acknowledged instead of silently dropping it.
 if(messages.filter(m=>!m.readAt).length>=100)fail(409,'Há 100 mensagens pendentes. Aguarde a leitura antes de enviar mais.');
 state.narrations=[...messages.filter(m=>!m.readAt),...messages.filter(m=>m.readAt).slice(-49),{
  id:crypto.randomUUID(),characterId:character.id,characterName:character.name,memberId:character.ownerId,
  title:title||'Uma mensagem do mestre',body,style,at:Date.now(),readAt:null
 }];
}

const actions=new Set(['narrationSend','narrationRead','narrationDraftSave','narrationDraftDelete','narrationDraftSend']);

export function mutateNarration(state,action,data={},access={}){
 if(!actions.has(action))return false;
 if(action==='narrationSend'){
  if(!access.master)fail(403,'Somente o mestre pode enviar narrações privadas.');
  const body=typeof data.body==='string'?data.body.trim():'';
  const title=typeof data.title==='string'?data.title.trim():'';
  if(!body||body.length>4000||title.length>120)fail(400,'Use um título de até 120 caracteres e uma mensagem de 1 a 4000 caracteres.');
  const style=narrationStyle(data.style??{},true);
  dispatchNarration(state,data.characterId,title,body,style);
 }else if(action==='narrationDraftSave'){
  if(!access.master)fail(403,'Somente o mestre pode preparar mensagens privadas.');
  const body=typeof data.body==='string'?data.body.trim():'';
  const title=typeof data.title==='string'?data.title.trim():'';
  if(!body||body.length>4000||title.length>120)fail(400,'Use um título de até 120 caracteres e uma mensagem de 1 a 4000 caracteres.');
  const style=narrationStyle(data.style??{},true);
  const characterId=typeof data.characterId==='string'?data.characterId.trim():'';
  if(characterId&&!state.characters.some(c=>c.id===characterId&&!c.hidden))fail(400,'Personagem destinatário indisponível.');
  const drafts=state.narrationDrafts||[];
  const existing=data.id?drafts.find(d=>d.id===data.id):null;
  if(data.id&&!existing)fail(404,'Mensagem preparada não encontrada.');
  if(!existing&&drafts.length>=60)fail(409,'Limite de 60 mensagens preparadas nesta campanha.');
  const entry={
   id:existing?.id||crypto.randomUUID(),
   characterId,
   title:title||'Uma mensagem do mestre',
   body,
   style,
   updatedAt:Date.now(),
   lastSentAt:existing?.lastSentAt||null,
   sentCount:existing?.sentCount||0
  };
  state.narrationDrafts=existing?drafts.map(d=>d===existing?entry:d):[entry,...drafts];
 }else if(action==='narrationDraftDelete'){
  if(!access.master)fail(403,'Somente o mestre pode excluir mensagens preparadas.');
  const drafts=state.narrationDrafts||[];
  if(!drafts.some(d=>d.id===data.id))fail(404,'Mensagem preparada não encontrada.');
  state.narrationDrafts=drafts.filter(d=>d.id!==data.id);
 }else if(action==='narrationDraftSend'){
  if(!access.master)fail(403,'Somente o mestre pode enviar mensagens preparadas.');
  const drafts=state.narrationDrafts||[];
  const draft=drafts.find(d=>d.id===data.id);
  if(!draft)fail(404,'Mensagem preparada não encontrada.');
  const targetId=(typeof data.characterId==='string'&&data.characterId.trim())||draft.characterId;
  dispatchNarration(state,targetId,draft.title,draft.body,narrationStyle(draft.style??{}));
  draft.lastSentAt=Date.now();
  draft.sentCount=(draft.sentCount||0)+1;
 }else{
  const message=(state.narrations||[]).find(m=>m.id===data.id);
  if(access.master||access.guest||!message||message.memberId!==access.memberId||!state.characters.some(c=>c.id===message.characterId&&!c.hidden&&c.ownerId===access.memberId))fail(403,'Mensagem indisponível.');
  message.readAt??=Date.now();
 }
 return true;
}
