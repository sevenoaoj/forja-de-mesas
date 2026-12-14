// 2-Column Live-Preview Studios for VTT Scene Objects: Clue, Local Sound, and Interactive Region.
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export function renderClueStudio({sceneId,point,grid,clueFieldsHtml,ui}){
 const {input,select,submit}=ui;
 const unit=grid?.unit||'m',cellSize=Number(grid?.size)||1.5;
 const reachChips=[1,2,3,5].map(r=>'<button type="button" class="btn small '+(r===2?'primary':'ghost')+'" data-vtt-radius-chip="'+r+'">'+r+' cél.</button>').join('');
 return input('kind','','clue','hidden')+input('sceneId','',sceneId,'hidden')+input('x','',point.x,'hidden')+input('y','',point.y,'hidden')+
  '<div class="studio-layout">'+
   '<div class="studio-fields">'+
    '<div class="studio-presets"><span class="studio-label">Tipo rápido</span><div class="studio-chip-row">'+
     '<button type="button" class="btn small ghost" data-clue-preset="free">🔍 Descoberta livre</button>'+
     '<button type="button" class="btn small ghost" data-clue-preset="approve">✋ Pedir autorização</button>'+
     '<button type="button" class="btn small ghost" data-clue-preset="check">🎲 Com teste / CD</button>'+
    '</div></div>'+
    '<div class="form-grid">'+
     input('label','Nome mostrado no mapa','Investigar','text','maxlength="80" required placeholder="Ex.: Gaveta trancada, Pegadas..."')+
     select('mode','Ao investigar',{auto:'Revelar automaticamente',approve:'Pedir autorização ao mestre'},'auto')+
    '</div>'+
    '<div class="studio-presets"><span class="studio-label">Alcance de investigação</span><div class="studio-chip-row">'+reachChips+'</div></div>'+
    input('radius','Alcance em células',2,'number','min=".25" max="80" step=".25" required')+
    '<details class="studio-advanced" data-clue-advanced open><summary>Descoberta, Diário, Teste e Recompensas</summary><div class="studio-advanced-body">'+clueFieldsHtml+'</div></details>'+
   '</div>'+
   '<aside class="studio-preview" data-clue-preview data-cell-size="'+esc(cellSize)+'" data-cell-unit="'+esc(unit)+'">'+
    '<span class="studio-label">Prévia no mapa</span>'+
    '<div class="vtt-mini-map-stage">'+
     '<div class="vtt-mini-ring" data-clue-ring style="--ring-scale:.45"></div>'+
     '<div class="vtt-mini-pin is-clue"><span>🔍</span></div>'+
     '<small class="vtt-mini-badge" data-clue-reach-badge>2 células · '+(2*cellSize).toLocaleString('pt-BR')+' '+esc(unit)+'</small>'+
    '</div>'+
    '<div class="vtt-mini-card">'+
     '<small class="muted" data-clue-mode-badge>Revelar automaticamente</small>'+
     '<h4 data-clue-prev-title>Investigar</h4>'+
     '<p class="muted" data-clue-prev-desc>O jogador verá a descrição ou nota vinculada ao se aproximar e investigar.</p>'+
    '</div>'+
   '</aside>'+
  '</div>'+
  '<div class="studio-footer"><p class="muted">Posicionado em ('+Math.round(point.x)+', '+Math.round(point.y)+'). Você pode editar ou remover clicando no pino.</p>'+submit('Colocar pista no mapa')+'</div>';
}

export function renderSoundStudio({sceneId,point,grid,files,ui}){
 const {esc:e,input,select,submit,button}=ui;
 if(!files.length){
  return '<p class="muted">Nenhum arquivo de áudio enviado ainda. Envie um efeito ou ambiente na aba Áudio → Soundboard para colocar no mapa.</p><div class="actions">'+button('Abrir Soundboard ↗','soundboardOpen','primary')+'</div>';
 }
 const unit=grid?.unit||'m',cellSize=Number(grid?.size)||1.5;
 const choices=Object.fromEntries(files.map(f=>[f.id,f.name]));
 const reachChips=[[3,'Curto (3)'],[6,'Sala (6)'],[12,'Pátio (12)'],[20,'Amplo (20)']].map(([r,l])=>'<button type="button" class="btn small '+(r===6?'primary':'ghost')+'" data-vtt-radius-chip="'+r+'">'+l+'</button>').join('');
 return input('kind','','sound','hidden')+input('sceneId','',sceneId,'hidden')+input('x','',point.x,'hidden')+input('y','',point.y,'hidden')+
  '<div class="studio-layout">'+
   '<div class="studio-fields">'+
    '<div class="cine-media-row">'+
     select('clipId','Arquivo do soundboard',choices,files[0].id)+
     '<button type="button" class="btn small" data-sound-studio-preview title="Ouvir prévia só no seu fone">🎧 Ouvir prévia</button>'+
    '</div>'+
    '<div class="studio-presets"><span class="studio-label">Alcance acústico</span><div class="studio-chip-row">'+reachChips+'</div></div>'+
    input('radius','Alcance em células',6,'number','min=".25" max="80" step=".25" required')+
    '<label class="check"><input type="checkbox" name="muffle" checked> Filtrar agudos atrás de paredes (oclusão acústica)</label>'+
   '</div>'+
   '<aside class="studio-preview" data-sound-preview data-cell-size="'+e(cellSize)+'" data-cell-unit="'+e(unit)+'">'+
    '<span class="studio-label">Alcance no mapa</span>'+
    '<div class="vtt-mini-map-stage">'+
     '<div class="vtt-mini-ring is-sound" data-sound-ring style="--ring-scale:.65"></div>'+
     '<div class="vtt-mini-pin is-sound"><span>🔊</span></div>'+
     '<small class="vtt-mini-badge" data-sound-reach-badge>6 células · '+(6*cellSize).toLocaleString('pt-BR')+' '+e(unit)+'</small>'+
    '</div>'+
    '<div class="vtt-mini-card">'+
     '<h4 data-sound-prev-name>'+e(files[0].name)+'</h4>'+
     '<p class="muted" data-sound-prev-muffle>✓ Paredes atenuam os agudos automaticamente.</p>'+
    '</div>'+
   '</aside>'+
  '</div>'+
  '<div class="studio-footer"><p class="muted">Jogadores ouvem o som mais alto conforme aproximam o token deste ponto.</p>'+submit('Colocar som no mapa')+'</div>';
}

export function renderRegionStudio({sceneId,point,scenes,cues,ui}){
 const {input,select,submit}=ui;
 const otherScenes=scenes.filter(s=>s.id!==sceneId);
 const w=Math.max(1,Math.round(Number(point.w||point.width)||2)),h=Math.max(1,Math.round(Number(point.h||point.height)||2));
 const hiddenCoords=Object.entries(point).map(([k,v])=>input(k,'',v,'hidden')).join('');
 return input('sceneId','',sceneId,'hidden')+hiddenCoords+input('trigger','','alert','hidden')+
  '<div class="studio-layout">'+
   '<div class="studio-fields">'+
    input('label','Nome do gatilho','','text','maxlength="80" required placeholder="Ex.: Entrada da Cripta, Armadilha da Ponte"')+
    '<div class="studio-presets"><span class="studio-label">Quando um personagem entrar na área</span>'+
     '<div class="region-action-cards">'+
      '<button type="button" class="region-action-card is-active" data-region-kind="alert"><strong>🔔 Avisar o mestre</strong><small>Mostra alerta discreto de entrada na cena.</small></button>'+
      '<button type="button" class="region-action-card" data-region-kind="scene" '+(otherScenes.length?'':'disabled')+'><strong>🗺 Pedir troca de mapa</strong><small>'+(otherScenes.length?'Leva o grupo para outra cena preparada.':'Crie outra cena primeiro.')+'</small></button>'+
      '<button type="button" class="region-action-card" data-region-kind="cinematic" '+(cues.length?'':'disabled')+'><strong>🎬 Exibir cinemática</strong><small>'+(cues.length?'Dispara uma cinemática pronta do Deck.':'Guarde uma cinemática primeiro.')+'</small></button>'+
     '</div>'+
    '</div>'+
    '<div data-region-target-scene hidden>'+(otherScenes.length?select('sceneTarget','Cena de destino',Object.fromEntries(otherScenes.map(s=>[s.id,s.name])),otherScenes[0].id):'')+'</div>'+
    '<div data-region-target-cinematic hidden>'+(cues.length?select('cinematicTarget','Cinemática do Deck',Object.fromEntries(cues.map(c=>[c.id,c.name])),cues[0].id):'')+'</div>'+
   '</div>'+
   '<aside class="studio-preview" data-region-preview>'+
    '<span class="studio-label">Área demarcada</span>'+
    '<div class="vtt-mini-map-stage">'+
     '<div class="vtt-mini-region-box"><span>'+w+' × '+h+' cél.</span></div>'+
    '</div>'+
    '<div class="vtt-mini-card">'+
     '<h4 data-region-prev-name>Novo gatilho</h4>'+
     '<p class="muted" data-region-prev-flow>Ao entrar → 🔔 Avisar o mestre</p>'+
    '</div>'+
   '</aside>'+
  '</div>'+
  '<div class="studio-footer"><p class="muted">Apenas o mestre vê a região no mapa até ela ser acionada.</p>'+submit('Criar gatilho')+'</div>';
}

export function updateVttObjectPreview(form){
 if(!form)return;
 const clueBox=form.querySelector('[data-clue-preview]');
 if(clueBox){
  const r=Math.max(.25,Number(form.elements.radius?.value)||2);
  const cellSize=Number(clueBox.dataset.cellSize)||1.5,unit=clueBox.dataset.cellUnit||'m';
  const ring=clueBox.querySelector('[data-clue-ring]');
  if(ring)ring.style.setProperty('--ring-scale',String(Math.min(1,Math.max(.22,r/8))));
  const badge=clueBox.querySelector('[data-clue-reach-badge]');
  if(badge)badge.textContent=r+' células · '+(r*cellSize).toLocaleString('pt-BR')+' '+unit;
  const title=clueBox.querySelector('[data-clue-prev-title]');
  if(title)title.textContent=(form.elements.label?.value||'').trim()||'Investigar';
  const mode=clueBox.querySelector('[data-clue-mode-badge]');
  if(mode)mode.textContent=form.elements.mode?.value==='approve'?'Pede autorização ao mestre':'Revela automaticamente';
  const desc=clueBox.querySelector('[data-clue-prev-desc]');
  if(desc)desc.textContent=(form.elements.description?.value||'').trim()||'O jogador verá a descrição ou nota vinculada ao investigar.';
 }
 const soundBox=form.querySelector('[data-sound-preview]');
 if(soundBox){
  const r=Math.max(.25,Number(form.elements.radius?.value)||6);
  const cellSize=Number(soundBox.dataset.cellSize)||1.5,unit=soundBox.dataset.cellUnit||'m';
  const ring=soundBox.querySelector('[data-sound-ring]');
  if(ring)ring.style.setProperty('--ring-scale',String(Math.min(1,Math.max(.22,r/20))));
  const badge=soundBox.querySelector('[data-sound-reach-badge]');
  if(badge)badge.textContent=r+' células · '+(r*cellSize).toLocaleString('pt-BR')+' '+unit;
  const name=soundBox.querySelector('[data-sound-prev-name]');
  if(name)name.textContent=form.elements.clipId?.selectedOptions?.[0]?.textContent||'Som local';
  const muffle=soundBox.querySelector('[data-sound-prev-muffle]');
  if(muffle)muffle.textContent=form.elements.muffle?.checked?'✓ Paredes atenuam os agudos automaticamente.':'Som atravessa paredes sem atenuação.';
 }
 const regionBox=form.querySelector('[data-region-preview]');
 if(regionBox){
  const trigger=form.elements.trigger?.value||'alert';
  const name=regionBox.querySelector('[data-region-prev-name]');
  if(name)name.textContent=(form.elements.label?.value||'').trim()||'Novo gatilho';
  const flow=regionBox.querySelector('[data-region-prev-flow]');
  if(flow){
   if(trigger.startsWith('scene/'))flow.textContent='Ao entrar → 🗺 Trocar para '+(form.elements.sceneTarget?.selectedOptions?.[0]?.textContent||'cena selecionada');
   else if(trigger.startsWith('cinematic/'))flow.textContent='Ao entrar → 🎬 Exibir '+(form.elements.cinematicTarget?.selectedOptions?.[0]?.textContent||'cinemática');
   else flow.textContent='Ao entrar → 🔔 Avisar o mestre';
  }
 }
}
