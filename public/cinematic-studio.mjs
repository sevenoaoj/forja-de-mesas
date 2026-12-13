import {cinematicStyle,captionSpeeds,cinematicTransitions,cinematicReveals} from '../model.mjs';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export const cinematicMoodPresets=Object.freeze({
 fire:{label:'🔥 Chamas',transition:'fire',reveal:'emerge',accent:'#f97316',background:'#160908',lettering:'#ffedd5'},
 mist:{label:'🌫 Bruma',transition:'mist',reveal:'fade',accent:'#94a3b8',background:'#0e131a',lettering:'#e2e8f0'},
 rift:{label:'✦ Arcano',transition:'rift',reveal:'sweep',accent:'#c084fc',background:'#130b1f',lettering:'#f5ebff'},
 water:{label:'🌊 Maré',transition:'water',reveal:'slit',accent:'#38bdf8',background:'#081520',lettering:'#e0f2fe'},
 earth:{label:'🪨 Ruína',transition:'earth',reveal:'emerge',accent:'#d97706',background:'#17120c',lettering:'#fef3c7'},
 curtain:{label:'🎭 Cortina',transition:'curtain',reveal:'fade',accent:'#f43f5e',background:'#180a10',lettering:'#ffe4e6'}
});

export function renderCinematicStudio(state,ui,{selected='',cue=null}={}){
 const {input,select,submit,button}=ui;
 const assets=state.cinematicLibrary||[];
 const style=cinematicStyle(cue||{});
 const tracks=assets.filter(a=>a.type.startsWith('audio/'));
 const visuals=assets.filter(a=>!a.type.startsWith('audio/'));
 const clip=visuals.find(a=>a.id===(cue?.mediaId||selected));
 const cues=state.cinematicCues||[];
 const groups=Object.fromEntries([['','Toda a mesa'],...(state.parties||[]).map(g=>[g.id,g.name])]);
 if(cue?.party&&!Object.hasOwn(groups,cue.party))groups[cue.party]='Grupo removido · escolha outro público';

 const deckSection=cues.length
  ?'<section class="studio-deck-section"><div class="studio-deck-head"><h3>Cinemáticas preparadas <small>'+cues.length+'</small></h3><span class="muted">Dispare em 1 clique para a mesa</span></div><div class="prepared-deck">'+
   cues.map(c=>{
    const st=cinematicStyle(c);
    const mediaName=visuals.find(a=>a.id===c.mediaId)?.name||'Somente texto';
    const trackName=tracks.find(a=>a.id===c.soundtrackId)?.name||'';
    const audience=groups[c.party||'']||'Toda a mesa';
    return '<article class="prepared-card" style="--prep-accent:'+esc(st.accent)+'">'+
     '<div class="prepared-card-body">'+
      '<div class="prepared-card-meta"><span class="prepared-chip">'+esc(audience)+'</span><span class="prepared-chip is-muted">'+esc(cinematicTransitions[st.transition]||st.transition)+'</span></div>'+
      '<h4>'+esc(c.name||'Cinemática sem nome')+'</h4>'+
      '<p>'+esc(c.text||mediaName)+(trackName?' · ♪ '+esc(trackName):'')+'</p>'+
     '</div>'+
     '<div class="prepared-card-actions">'+
      '<button type="button" class="btn small primary" data-act="cinematicFire" data-id="'+esc(c.id)+'">▶ Transmitir</button>'+
      '<button type="button" class="btn small ghost" data-act="cinematicPreviewCue" data-id="'+esc(c.id)+'">Prévia</button>'+
      '<button type="button" class="btn small ghost" data-act="cinematicLoad" data-id="'+esc(c.id)+'">Editar</button>'+
      '<button type="button" class="btn small ghost danger" data-act="cinematicForget" data-id="'+esc(c.id)+'" aria-label="Excluir '+esc(c.name)+'">×</button>'+
     '</div>'+
    '</article>';
   }).join('')+
  '</div></section>'
  :'';

 const moodChips='<div class="studio-presets"><span class="studio-label">Atmosfera rápida</span><div class="studio-chip-row">'+
  Object.entries(cinematicMoodPresets).map(([id,p])=>
   '<button type="button" class="btn small ghost studio-tone-chip" data-cine-preset="'+id+'" style="--chip-color:'+p.accent+';--chip-bg:'+p.background+'"><i></i>'+esc(p.label)+'</button>'
  ).join('')+'</div></div>';

 const utilityBar='<div class="cine-utility-bar">'+
  button('Verificar carregamento','mediaCheckDesk','small ghost')+
  button('Preparar abertura de sessão','sessionOpening','small ghost')+
 '</div>';

 const currentMediaLabel=clip?.name||'Somente texto';
 const currentTrackLabel=tracks.find(a=>a.id===cue?.soundtrackId)?.name||'Sem trilha';

 return utilityBar+deckSection+
  input('id','',cue?.id||'','hidden')+
  '<div class="studio-layout">'+
   '<div class="studio-fields">'+
    (cue?.id?'<div class="studio-editing-banner"><span>Editando: <strong>'+esc(cue.name)+'</strong></span><button type="button" class="btn small ghost" data-act="cinematicDesk">+ Nova cinemática</button></div>':'')+
    moodChips+
    input('name','Nome no deck (só o mestre vê)',cue?.name||'','text','maxlength="80" placeholder="Ex.: Chegada do Dragão, Abertura da Sessão"')+
    input('text','Texto da revelação (opcional)',cue?.text||'','text','maxlength="240" placeholder="As portas antigas se abrem em silêncio…"')+
    '<div class="cine-media-row">'+
     select('mediaId','Mídia da revelação',Object.fromEntries([['','Somente texto'],...visuals.map(a=>[a.id,a.name])]),clip?.id||'')+
     button('Enviar mídia','cinematicUpload','small','plus')+
    '</div>'+
    '<div class="cine-media-row">'+
     select('soundtrackId','Trilha sonora',Object.fromEntries([['','Sem trilha'],...tracks.map(a=>[a.id,a.name])]),cue?.soundtrackId||'')+
     button('Enviar música','cinematicUpload','small','plus','audio')+
    '</div>'+
    '<div class="form-grid">'+
     select('party','Quem vai assistir',groups,cue?.party||'')+
     input('duration','Tempo de exibição (s)',cue?.duration??20,'number','min="1" max="600" required')+
    '</div>'+
    '<details class="studio-advanced"><summary>Transição, aparecimento, cores e biblioteca</summary><div class="studio-advanced-body">'+
     '<div class="form-grid">'+
      select('transition','Transição de entrada',cinematicTransitions,style.transition)+
      input('intro','Duração da entrada (s)',cue?.intro??4,'number','min="0" max="30" required')+
     '</div>'+
     '<div class="form-grid">'+
      select('reveal','Aparecimento da mídia',cinematicReveals,style.reveal)+
      input('revealSeconds','Duração do aparecimento (s)',style.revealSeconds,'number','min="0" max="5" step="0.1" required')+
     '</div>'+
     select('captionSpeed','Velocidade da legenda',captionSpeeds,style.captionSpeed)+
     '<div class="cine-palette">'+
      input('accent','Cor do efeito',style.accent,'color')+
      input('background','Fundo',style.background,'color')+
      input('lettering','Texto',style.lettering,'color')+
     '</div>'+
     ((visuals.length||tracks.length)?'<div class="actions">'+(visuals.length?button('Excluir mídia selecionada','cinematicDelete','small ghost danger'):'')+(tracks.length?button('Excluir trilha selecionada','cinematicDelete','small ghost danger','','audio'):'')+'</div>':'')+
    '</div></details>'+
   '</div>'+
   '<aside class="studio-preview">'+
    '<span class="studio-label">Palco de prévia (16:9)</span>'+
    '<div class="cine-preview-stage" data-cine-preview style="--cine-bg:'+esc(style.background)+';--cine-accent:'+esc(style.accent)+';--cine-text:'+esc(style.lettering)+'">'+
     '<div class="cine-preview-glow" aria-hidden="true"></div>'+
     '<div class="cine-preview-badges"><span data-cine-prev-transition>'+esc(cinematicTransitions[style.transition]||style.transition)+'</span><span data-cine-prev-media>'+esc(currentMediaLabel)+'</span></div>'+
     '<p class="cine-preview-caption" data-cine-prev-text>'+esc(cue?.text||'Texto da revelação aparecerá aqui…')+'</p>'+
     '<small class="cine-preview-foot" data-cine-prev-track>♪ '+esc(currentTrackLabel)+'</small>'+
    '</div>'+
    '<div class="studio-preview-actions">'+button('Prévia em tela cheia (só mestre)','cinematicPreview','small ghost')+'</div>'+
   '</aside>'+
  '</div>'+
  '<div class="studio-footer">'+
   '<p class="muted">Guarde no deck para disparar em 1 clique durante o jogo ou transmita imediatamente.</p>'+
   '<div class="actions">'+
    button(cue?.id?'Atualizar no deck':'Guardar no deck','cinematicSave','small')+
    submit('Transmitir agora ▶')+
   '</div>'+
  '</div>';
}

export function updateCinematicStudioPreview(form,{presetId=''}={}){
 if(!form)return;
 const field=name=>form.elements?.[name];
 if(presetId&&Object.hasOwn(cinematicMoodPresets,presetId)){
  const p=cinematicMoodPresets[presetId];
  if(field('transition'))field('transition').value=p.transition;
  if(field('reveal'))field('reveal').value=p.reveal;
  if(field('accent'))field('accent').value=p.accent;
  if(field('background'))field('background').value=p.background;
  if(field('lettering'))field('lettering').value=p.lettering;
 }
 const stage=form.querySelector('[data-cine-preview]');
 if(!stage)return;
 const bg=field('background')?.value||'#0e1018';
 const accent=field('accent')?.value||'#c084fc';
 const text=field('lettering')?.value||'#f5ebff';
 stage.style.setProperty('--cine-bg',bg);
 stage.style.setProperty('--cine-accent',accent);
 stage.style.setProperty('--cine-text',text);
 const tKey=field('transition')?.value||'fade';
 const tEl=stage.querySelector('[data-cine-prev-transition]');
 if(tEl)tEl.textContent=cinematicTransitions[tKey]||tKey;
 const mEl=stage.querySelector('[data-cine-prev-media]');
 if(mEl)mEl.textContent=field('mediaId')?.selectedOptions?.[0]?.textContent||'Somente texto';
 const cEl=stage.querySelector('[data-cine-prev-text]');
 if(cEl)cEl.textContent=(field('text')?.value||'').trim()||'Texto da revelação aparecerá aqui…';
 const trEl=stage.querySelector('[data-cine-prev-track]');
 if(trEl)trEl.textContent='♪ '+(field('soundtrackId')?.selectedOptions?.[0]?.textContent||'Sem trilha');
}
