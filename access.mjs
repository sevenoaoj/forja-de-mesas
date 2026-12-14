import {sharingView} from './player-sharing.mjs';
import {injuredPortrait,cinematicStyle,campaignParties,outsideParty,tokenCharacterId,characterType,isPlayerCharacter} from './model.mjs';
import {sessionLogView} from './session-log.mjs';
import {inventoryView,publicItemToken} from './inventory-model.mjs';
import {journalView} from './journal-model.mjs';
import {sheetTemplatesView} from './sheet-template-model.mjs';
import {narrationView} from './narration-model.mjs';
import {messageView} from './chat-model.mjs';

const fail=(status,message)=>{throw Object.assign(new Error(message),{status});};

export function accessFor(row,key) {
  if (key===row.owner) return {master:true};
  if (key===row.player) return {master:false,guest:true};
  if (row.state?.spectatorInvite && key===row.state.spectatorInvite) return {master:false,guest:true,spectatorInvite:true};
  const member=row.state.members?.find(member=>member.key===key);
  if (!member) return null;
  if (member.role==='spectator') return {master:false,spectator:true,memberId:member.id,npcId:member.npcId||'',spectatorName:member.name||'Espectador'};
  return {master:false,memberId:member.id};
}

export function assignedNpc(state,access) {
  if (!access?.spectator||!access.npcId) return null;
  return (state.characters||[]).find(c=>c.id===access.npcId&&!c.hidden&&characterType(c)==='npc')||null;
}

export function ownedCharacter(state,access) {
  if (access?.spectator) return assignedNpc(state,access);
  return access?.memberId ? state.characters.find(character=>!character.hidden&&isPlayerCharacter(character)&&character.ownerId===access.memberId) : null;
}

export function requireOwnCharacter(state,access,id) {
  const character=state.characters.find(character=>character.id===id);
  const ownsAsSpectator=Boolean(access.spectator&&assignedNpc(state,access)?.id===character?.id);
  if (!character || !access.master&&!ownsAsSpectator&&(character.hidden||!isPlayerCharacter(character)||!access.memberId||character.ownerId!==access.memberId)) {
    fail(403,'Você pode acessar os detalhes apenas do seu personagem.');
  }
  return character;
}

const spectatorNpcActions=new Set(['tokenMove','tokenRotate','roll','sheetCounter','combatEndOwn','chatSend','spectatorName']);
export function authorizeAction(state,access,action,data) {
  if (access.master) return;
  if (access.guest) fail(403,'Entre na campanha e escolha um personagem.');
  if (access.spectator) {
    if (action==='spectatorName'||action==='chatSend') return;
    const npc=assignedNpc(state,access);
    if (!npc||!spectatorNpcActions.has(action)) fail(403,'Modo espectador: peça ao mestre para atribuir um NPC se quiser interagir.');
    if (action==='sheetCounter') requireOwnCharacter(state,access,data.id);
    if (action==='tokenMove'||action==='tokenRotate') {
      const token=state.tokens.find(token=>token.id===data.id);
      if (!token || tokenCharacterId(state,token)!==npc.id) fail(403,'Você pode mover apenas o token do NPC atribuído.');
    }
    return;
  }
  if (action==='characterClaim') return;
  if (action==='character'&&!data.id) {
    if (ownedCharacter(state,access)) fail(409,'Você já possui um personagem nesta campanha.');
    return;
  }
  const own=ownedCharacter(state,access);
  if (!own) fail(403,'Escolha ou crie seu personagem para entrar na mesa.');
  if (['character','sheetValue','sheetAppearance','bodyStressStep','sheetCounter','sheetTrack','sheetFields','sheetPortraitDelete','sheetPortraitSelect','companionSave','companionDelete','injurySettings','sheetHistoryRestore','sheetEntry','sheetMastery','dndAdd','dndRest','dndCast'].includes(action)) {
    requireOwnCharacter(state,access,data.id);
  }
  if (action==='tokenMove'||action==='tokenRotate') {
    const token=state.tokens.find(token=>token.id===data.id);
    if (!token || tokenCharacterId(state,token)!==own.id) fail(403,'Você pode mover apenas os tokens do seu personagem.');
  }
}

function fullCharacter(state,character,master=false) {
  const {ownerId,presentation,npcNotes,...data}=character;
  return {...data,...(master&&npcNotes?{npcNotes}:{}),...(character.injury?{basePortrait:character.portrait||null}:{}),portrait:injuredPortrait(state,character)||character.portrait,characterType:characterType(character),access:'full',claimed:Boolean(ownerId)};
}

const rollActor=name=>String(name||'').trim().toLocaleLowerCase('pt-BR');
export function rollView(state,master,viewer,spectator=false) {
  if(master)return state.rolls||[];
  const hidden=state.characters.filter(character=>character.hidden||(!spectator&&outsideParty(character,viewer)));
  const ids=new Set(hidden.map(c=>c.id)),names=new Set(hidden.map(c=>rollActor(c.name)).filter(Boolean));
  return (state.rolls||[]).filter(roll=>roll.visibility==='public'&&(roll.characterId?!ids.has(roll.characterId):!names.has(rollActor(roll.actor))));
}

export function rollVersion(rolls) {
  let hash=2166136261;
  for(const roll of rolls)for(const char of String(roll.id||'')){hash^=char.charCodeAt(0);hash=Math.imul(hash,16777619);}
  return rolls.length+'-'+(hash>>>0).toString(36);
}

export function canAssist(state,helper,target){
 const ally=state.characters.find(c=>c.id===target.characterId);
 return Boolean(helper?.ownerId&&ally?.ownerId===target.memberId&&helper.ownerId!==ally.ownerId&&helper.id!==ally.id&&!helper.hidden&&!ally.hidden&&isPlayerCharacter(helper)&&isPlayerCharacter(ally)&&(helper.party||'')===(ally.party||''));
}
export function checkRequestView(state,access){
  const viewer=ownedCharacter(state,access);
  if(!viewer&&!access.master)return [];
  return (state.checkRequests||[]).flatMap(check=>{
    const targets=check.targets.filter(target=>access.master||target.characterId===viewer.id&&target.memberId===access.memberId);
    const allies=check.allowHelp&&!access.master?check.targets.filter(t=>!t.result&&canAssist(state,viewer,t)&&(!t.help||t.help.helper===viewer.id)).map(t=>({id:t.characterId,name:t.name,...(t.help?{offered:true,effect:t.help.effect}: {})})):[];
    if(!targets.length&&!allies.length||!access.master&&check.closed)return [];
    return [{id:check.id,label:check.label,closed:check.closed,...(allies.length?{allies}:{}),...(check.allowHelp?{allowHelp:true}:{}),
      ...(access.master||targets.length&&check.showDc?{dc:check.dc}:{}),
      targets:targets.map(({memberId,...target})=>{
        if(!access.master||!target.result)return target;
        const {id,formula,total}=target.result;
        return {...target,result:{id,formula,total}};
      })}];
  });
}
// Requests are immutable after creation except for each participant's single result.
export function checkVersion(checks){
  return rollVersion(checks.map(check=>({id:JSON.stringify(check)})));
}
export function cinematicView(state,access){
  const run=state.cinematicRun;
  if(!run||Date.now()>=run.endsAt)return null;
  const viewer=ownedCharacter(state,access);
  if(!access.master){
    if(access.spectator){if(run.party)return null;}
    else if(!viewer||run.party&&viewer.party!==run.party)return null;
  }
  const asset=state.cinematicLibrary?.find(a=>a.id===run.mediaId);
  return {id:run.id,text:run.text,soundtrackId:run.soundtrackId||'',...cinematicStyle(run),startedAt:run.startedAt,revealAt:run.revealAt,endsAt:run.endsAt,media:asset?{id:asset.id,type:asset.type}:null};
}
export function publicState(state,access) {
  const {mediaCheck,investigationReceipts,materialShares,sessionLog,cinematicCues,cinematicRun,cinematicLibrary,parties,gmResources,sheetStarter,members,spectatorInvite,spectatorVision,notes,initiative,gmScreen,sceneLibrary,inventory,journal,sheetTemplates,narrations,narrationDrafts,messages,...base}=state;
  const own=ownedCharacter(state,access);
  const shared={...base,messages:messageView(state,access,own),checkRequests:checkRequestView(state,access),cinematic:cinematicView(state,access),tokens:(base.tokens||[]).filter(t=>access.master||!t.hidden).map(t=>publicItemToken(t,access.master)),...(base.table?{table:{...base.table,...(!access.master&&base.table.exploration?{exploration:[]}:{}),lootEvents:(base.table.lootEvents||[]).filter(e=>access.master||e.public!==false)}}:{}),inventory:inventoryView(state,access),narrations:narrationView(state,access),journal:journalView(state,access),sheetTemplates:sheetTemplatesView(state,access)};
  shared.sessionLog=sessionLogView(state,access.master,own,shared.journal,shared.inventory);
  const visionMode=['players','full','none'].includes(spectatorVision)?spectatorVision:'players';
  if (access.master) {
    const spectators=(members||[]).filter(m=>m.role==='spectator').map(m=>({id:m.id,name:m.name||'Espectador',npcId:m.npcId||''}));
    return {...shared,spectatorInvite:spectatorInvite||'',spectatorVision:visionMode,spectators,cinematicCues:cinematicCues||[],cinematicLibrary:cinematicLibrary||[],narrationDrafts:narrationDrafts||[],parties:campaignParties(state),gmResources:gmResources||{},...(sheetStarter?{sheetStarter}:{}),characters:state.characters.map(c=>fullCharacter(state,c,true)),notes,initiative,gmScreen};
  }
  const spectatorNpc=access.spectator?assignedNpc(state,access):null;
  return {
    ...shared,...(access.spectator?{spectatorVision:visionMode}:{}),...(own?.party&&campaignParties(state).find(g=>g.id===own.party)?.emblem?{partyEmblem:campaignParties(state).find(g=>g.id===own.party).emblem}:{}),sharing:sharingView(state,own),
    investigationReceipts:own&&!access.spectator?(investigationReceipts||[]).filter(r=>r.characterId===own.id&&r.memberId===access.memberId).map(({id,location,from,items})=>({
      id,location,from,items:items.map(item=>item.kind?item:{...item,kind:shared.inventory.find(e=>e.id===item.itemId)?.kind})
    })):[],
    characters:state.characters.filter(character=>!character.hidden&&(access.spectator||!outsideParty(character,own))).map(character=>
      (spectatorNpc&&character.id===spectatorNpc.id)||(isPlayerCharacter(character)&&character.ownerId===access.memberId&&access.memberId&&!access.spectator) ? fullCharacter(state,character) : {
        id:character.id,name:character.name,concept:character.concept,color:character.color,
        portrait:injuredPortrait(state,character)||character.portrait,characterType:characterType(character),access:'summary',available:!access.spectator&&isPlayerCharacter(character)&&!character.ownerId
      }),
    rolls:rollView(state,false,own,Boolean(access.spectator))
  };
}
