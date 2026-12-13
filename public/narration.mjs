import {narrationFonts,narrationPresets,narrationStyle,narrationContrast,defaultNarrationStyle} from '../narration-style.mjs';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export function applyNarrationStyle(root,value){
 const style=narrationStyle(value);
 for(const [key,val] of Object.entries({text:style.textColor,background:style.backgroundColor,accent:style.accentColor,font:narrationFonts[style.font].family,size:style.size+'px',align:style.align}))root.style?.setProperty('--narration-'+key,val);
 return style;
}

export function narrationFormData(form){
 const get=name=>form.get(name);
 return {
  id:get('draftId')||undefined,
  characterId:get('characterId')||'',
  title:get('title'),
  body:get('body'),
  style:{
   textColor:get('textColor'),backgroundColor:get('backgroundColor'),accentColor:get('accentColor'),
   font:get('font'),effect:get('effect'),speed:Number(get('speed')),size:Number(get('size')),align:get('align')
  }
 };
}

export function renderPreparedNarrations(row,ui,{compact=false}={}){
 const drafts=row.state.narrationDrafts||[];
 const recipients=(row.state.characters||[]).filter(c=>c.claimed&&!c.hidden);
 const allChars=row.state.characters||[];
 if(!drafts.length){
  return compact
   ?'<p class="muted">Nenhuma mensagem preparada. Use <strong>Narrar</strong> para separar mensagens privadas antes da sessão.</p>'
   :'';
 }
 return '<div class="prepared-deck'+(compact?' is-compact':'')+'">'+drafts.map(d=>{
  const accent=d.style?.accentColor||'#e9c982';
  const bound=allChars.find(c=>c.id===d.characterId&&!c.hidden);
  const boundClaimed=bound&&bound.claimed;
  const targetPicker=!boundClaimed&&recipients.length
   ?'<select class="prepared-target-select" data-draft-target="'+esc(d.id)+'" aria-label="Destinatário de '+esc(d.title)+'">'+recipients.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.name)+'</option>').join('')+'</select>'
   :'';
  const targetBadge=boundClaimed
   ?'<span class="prepared-chip">Para: '+esc(bound.name)+'</span>'
   :(bound?'<span class="prepared-chip is-muted">'+esc(bound.name)+' (sem jogador)</span>':'<span class="prepared-chip is-muted">Escolher na hora</span>');
  const canSend=Boolean(boundClaimed||recipients.length);
  return '<article class="prepared-card" style="--prep-accent:'+esc(accent)+'">'+
   '<div class="prepared-card-body">'+
    '<div class="prepared-card-meta">'+targetBadge+(d.lastSentAt?'<span class="prepared-sent-badge">✓ Enviada'+(d.sentCount>1?' ×'+d.sentCount:'')+'</span>':'')+'</div>'+
    '<h4>'+esc(d.title||'Uma mensagem do mestre')+'</h4>'+
    '<p>'+esc(d.body)+'</p>'+
   '</div>'+
   '<div class="prepared-card-actions">'+
    targetPicker+
    '<button type="button" class="btn small primary" data-act="narrationDraftSend" data-id="'+esc(d.id)+'" '+(canSend?'':'disabled title="Nenhum jogador conectado com personagem"')+'>▶ Enviar</button>'+
    (!compact?'<button type="button" class="btn small ghost" data-act="narrationDraftLoad" data-id="'+esc(d.id)+'">Editar</button><button type="button" class="btn small ghost danger" data-act="narrationDraftDelete" data-id="'+esc(d.id)+'" aria-label="Excluir '+esc(d.title)+'">×</button>':'')+
   '</div>'+
  '</article>';
 }).join('')+'</div>';
}

export function narrationComposer(row,ui,saved,characterId,draft=null){
 const {input,select,area,submit,button}=ui;
 const style=narrationStyle(draft?.style||saved||defaultNarrationStyle);
 const claimed=(row.state.characters||[]).filter(c=>c.claimed&&!c.hidden);
 const allActive=(row.state.characters||[]).filter(c=>!c.hidden);
 const drafts=row.state.narrationDrafts||[];
 const history=[...(row.state.narrations||[])].sort((a,b)=>b.at-a.at).slice(0,20);
 const selectedCharId=draft?draft.characterId:(claimed.find(c=>c.id===characterId)?.id||claimed[0]?.id||'');

 const recipientOptions={'':'Escolher destinatário na hora (só preparar)'};
 for(const c of allActive){
  recipientOptions[c.id]=c.name+(c.claimed?'':' · sem jogador ainda');
 }

 const presetChips='<div class="studio-presets"><span class="studio-label">Atmosfera rápida</span><div class="studio-chip-row">'+
  Object.entries(narrationPresets).map(([id,p])=>
   '<button type="button" class="btn small ghost studio-tone-chip" data-narration-preset="'+id+'" style="--chip-color:'+p.accentColor+';--chip-bg:'+p.backgroundColor+'"><i></i>'+esc(p.label)+'</button>'
  ).join('')+'</div></div>';

 const preparedSection=drafts.length
  ?'<section class="studio-deck-section"><div class="studio-deck-head"><h3>Mensagens preparadas <small>'+drafts.length+'</small></h3><span class="muted">Dispare em 1 clique durante a sessão</span></div>'+renderPreparedNarrations(row,ui)+'</section>'
  :'';

 const formFields=
  '<input type="hidden" name="draftId" value="'+esc(draft?.id||'')+'">'+
  '<div class="studio-layout">'+
   '<div class="studio-fields">'+
    (draft?'<div class="studio-editing-banner"><span>Editando mensagem preparada</span><button type="button" class="btn small ghost" data-act="narrationCompose">+ Nova mensagem</button></div>':'')+
    select('characterId','Destinatário',recipientOptions,selectedCharId)+
    input('title','Título (opcional)',draft?.title||'','text','maxlength="120" placeholder="Você percebe algo…"')+
    area('body','Narração privada',draft?.body||'','required maxlength="4000" rows="5" placeholder="Um sussurro atravessa sua mente…"')+
    presetChips+
    '<details class="studio-advanced"><summary>Personalizar fonte, velocidade e cores</summary><div class="studio-advanced-body">'+
     select('preset','Preset de atmosfera',Object.fromEntries(Object.entries(narrationPresets).map(([id,p])=>[id,p.label])),'candle')+
     '<div class="form-grid">'+
      select('font','Fonte',Object.fromEntries(Object.entries(narrationFonts).map(([id,p])=>[id,p.label])),style.font)+
      select('size','Tamanho do texto',{'20':'Confortável','24':'Grande','28':'Dramático','32':'Muito grande'},String(style.size))+
      select('effect','Entrada do texto',{typewriter:'Caractere por caractere',instant:'Texto completo'},style.effect)+
      input('speed','Velocidade (caracteres/s)',style.speed,'number','min="8" max="80" step="1" required')+
      select('align','Alinhamento',{center:'Centralizado',left:'À esquerda'},style.align)+
     '</div>'+
     '<div class="narration-colors">'+
      input('textColor','Texto',style.textColor,'color')+
      input('backgroundColor','Fundo',style.backgroundColor,'color')+
      input('accentColor','Destaque',style.accentColor,'color')+
     '</div>'+
    '</div></details>'+
   '</div>'+
   '<aside class="studio-preview">'+
    '<span class="studio-label">Prévia do jogador</span>'+
    '<section class="narration-preview-card" data-narration-mini aria-label="Prévia da aparência"><p class="narration-eyebrow">MENSAGEM DO MESTRE</p><h3 data-narration-mini-title>'+esc(draft?.title||'Você percebe algo…')+'</h3><p data-narration-mini-body>'+esc(draft?.body||'Um sussurro atravessa sua mente…')+'</p></section>'+
    '<p class="muted studio-contrast-note" data-narration-contrast role="status"></p>'+
    '<div class="studio-preview-actions">'+button('Prévia em tela cheia','narrationPreview','small ghost')+'</div>'+
   '</aside>'+
  '</div>'+
  '<div class="studio-footer">'+
   '<p class="muted">'+(claimed.length?'Guarde para enviar depois com 1 clique ou envie imediatamente ao destinatário.':'Nenhum jogador conectado ainda — você já pode guardar mensagens preparadas para a sessão.')+'</p>'+
   '<div class="actions">'+
    button(draft?'Atualizar preparada':'Guardar nas preparadas','narrationDraftSave','small')+
    (claimed.length?submit('Enviar agora ▶'):'')+
   '</div>'+
  '</div>';

 const historySection=history.length
  ?'<details class="studio-history"><summary>Histórico de enviadas ('+history.length+')</summary><div class="narration-history">'+history.map(m=>'<article><strong>'+esc(m.characterName)+' · '+(m.readAt?'✓ Leitura confirmada':'Aguardando leitura')+'</strong><h3>'+esc(m.title)+'</h3><p>'+esc(m.body)+'</p></article>').join('')+'</div></details>'
  :'';

 return {content:preparedSection+formFields+historySection,hasRecipients:true};
}

export function updateNarrationComposer(form,{preset=false,presetId=''}={}){
 if(!form)return;
 const field=name=>form.querySelector('[name="'+name+'"]');
 if(preset||presetId){
  const chosen=presetId||field('preset')?.value;
  if(presetId&&field('preset'))field('preset').value=presetId;
  const selection=narrationPresets[chosen];
  if(selection)for(const key of ['textColor','backgroundColor','accentColor','font'])if(field(key))field(key).value=selection[key];
 }
 const mini=form.querySelector('[data-narration-mini]');if(!mini)return;
 const data=narrationFormData(new FormData(form)),style=applyNarrationStyle(mini,data.style);
 mini.querySelector('[data-narration-mini-title]').textContent=data.title?.trim()||'Você percebe algo…';
 mini.querySelector('[data-narration-mini-body]').textContent=data.body?.trim()||'Um sussurro atravessa sua mente…';
 const warning=form.querySelector('[data-narration-contrast]');
 if(warning)warning.textContent=narrationContrast(style.textColor,style.backgroundColor)<4.5||narrationContrast(style.accentColor,style.backgroundColor)<3?'⚠ Aumente o contraste das cores antes de enviar.':'✓ Contraste legível — pronto para enviar.';
 if(field('speed'))field('speed').readOnly=style.effect==='instant';
}

export function createNarrationDisplay(root,{acknowledge=async()=>{},report=()=>{},schedule=setTimeout,cancel=clearTimeout,reducedMotion=()=>Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches)}={}){
 let identity='',revision=-1,messages=[],active=null,busy=false,timer,writing=false,parts=[],position=0,paused=false;
 const dismissed=new Set();
 const node=selector=>root.querySelector?.(selector);
 function stopTimer(){if(timer!==undefined)cancel(timer);timer=undefined;writing=false;paused=false;}
 function hide(){stopTimer();if(root.open)root.close?.();root.hidden=true;root.innerHTML='';active=null;}
 function reveal(){
  if(!active)return;stopTimer();
  const text=node('[data-narration-text]');if(text)text.textContent=active.body;
  const skip=node('[data-narration-reveal]');if(skip)skip.hidden=true;
  const status=node('[data-narration-status]');if(status)status.textContent='Mensagem completa';
 }
 function step(){
  timer=undefined;if(!active||!writing)return;
  if(globalThis.document?.hidden){paused=true;return;}
  paused=false;position++;
  const text=node('[data-narration-text]'),area=node('.narration-copy');
  const follow=area&&area.scrollTop>=Math.max(0,(text?.offsetHeight||0)-area.clientHeight)-24;
  if(text)text.textContent=parts.slice(0,position).join('');
  if(follow)area.scrollTop=Math.max(0,text.offsetHeight-area.clientHeight);
  if(position>=parts.length){reveal();return;}
  const char=parts[position-1],pause=/[.!?…]/u.test(char)?4:/[,;:\n]/u.test(char)?2:1;
  timer=schedule(step,1000/active.style.speed*pause);
 }
 function show(message){
  active={...message,style:narrationStyle(message.style||{effect:'instant'})};
  applyNarrationStyle(root,active.style);
  const animate=active.style.effect==='typewriter'&&!reducedMotion();
  root.innerHTML='<button type="button" class="dice-dismiss narration-dismiss" data-narration-dismiss aria-label="Fechar mensagem">×</button><header class="narration-heading"><span class="narration-seal" aria-hidden="true">✦</span><p class="narration-eyebrow">'+(active.preview?'PRÉVIA · MENSAGEM DO MESTRE':'MENSAGEM DO MESTRE')+'</p><p class="narration-recipient">Uma narração privada para você</p></header><h2 id="narration-heading">'+esc(active.title||'Uma mensagem do mestre')+'</h2><div class="narration-copy"><p class="narration-space" aria-hidden="true">'+esc(active.body)+'</p><p class="narration-body" data-narration-text aria-hidden="true">'+(animate?'':esc(active.body))+'</p><p class="narration-accessible">'+esc(active.body)+'</p></div><footer class="narration-footer"><span class="narration-status" data-narration-status role="status">'+(animate?'A mensagem está sendo escrita…':'Mensagem completa')+'</span><div class="actions"><button class="btn" type="button" data-narration-reveal '+(animate?'':'hidden')+'>Revelar texto completo</button><button class="btn primary" type="button" data-narration-dismiss>'+(active.preview?'Fechar prévia':'Entendido')+'</button></div><p>Só você e o mestre recebem esta mensagem.</p></footer>';
  root.hidden=false;
  if(!root.open)root.showModal?.();
  if(animate){
   parts=typeof Intl.Segmenter==='function'?[...new Intl.Segmenter('pt-BR',{granularity:'grapheme'}).segment(active.body)].map(p=>p.segment):Array.from(active.body);
   position=0;writing=true;timer=schedule(step,1000/active.style.speed);
  }
 }
 function next(){
  if(active||busy||globalThis.document?.hidden)return;
  const message=messages.find(m=>!m.readAt&&!dismissed.has(m.id));
  if(message)show(message);else hide();
 }
 async function dismiss(){
  if(!active||busy)return;
  if(writing){reveal();return;}
  const message=active,key=identity;
  if(message.preview){hide();next();return;}
  busy=true;
  const status=node('[data-narration-status]');if(status)status.textContent='Confirmando leitura…';
  try{await acknowledge(message.id);if(identity!==key)return;dismissed.add(message.id);hide();}
  catch(error){if(identity===key){if(status)status.textContent='Leitura não confirmada. Tente novamente.';report(error.message);}}
  finally{busy=false;if(identity===key)next();}
 }
 root.addEventListener('click',event=>{
  if(event.target.closest('[data-narration-reveal]')){reveal();return;}
  if(event.target.closest('[data-narration-dismiss]'))dismiss();
 });
 root.addEventListener('cancel',event=>{event.preventDefault();dismiss();});
 return {
  sync(row){
   // Audio polls may omit characterId. Omission is not a change of recipient.
   const base=row.id+'/'+Boolean(row.master);
   const recipient=Object.hasOwn(row,'characterId')?(row.characterId||''):identity.startsWith(base+'/')?identity.slice(base.length+1):'';
   const key=base+'/'+recipient;
   if(identity!==key){hide();identity=key;revision=-1;messages=[];dismissed.clear();}
   if(row.rev<revision||!Array.isArray(row.state?.narrations))return;
   revision=row.rev;messages=row.master?[]:row.state.narrations;
   if(active&&!active.preview&&!busy&&!messages.some(m=>m.id===active.id&&!m.readAt))hide();
   next();
  },
  preview(message){hide();show({...message,preview:true});},
  resume(){if(active&&writing&&reducedMotion()){reveal();return;}if(active&&paused){step();return;}next();}
 };
}
