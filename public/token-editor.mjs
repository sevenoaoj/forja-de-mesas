import {characterColors,characterColorHex} from '../model.mjs';
import {tokenIcons,tokenIconIds,tokenIconSvg} from '../token-icons.mjs';
const esc=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const filePreviews=new WeakMap();

function visionConeSvg(vision,color){
 if(!vision?.enabled)return '';
 const angle=Math.max(1,Math.min(360,Number(vision.angle)||360));
 const rot=Number(vision.rotation)||0;
 if(angle>=359)return '<svg class="token-vision-svg" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52" fill="'+color+'" fill-opacity=".16" stroke="'+color+'" stroke-opacity=".55" stroke-dasharray="4 3"/></svg>';
 const rad=deg=>(deg-90)*Math.PI/180,half=angle/2;
 const x1=60+52*Math.cos(rad(rot-half)),y1=60+52*Math.sin(rad(rot-half));
 const x2=60+52*Math.cos(rad(rot+half)),y2=60+52*Math.sin(rad(rot+half));
 const large=angle>180?1:0;
 return '<svg class="token-vision-svg" viewBox="0 0 120 120" aria-hidden="true"><path d="M60 60 L'+x1.toFixed(1)+' '+y1.toFixed(1)+' A52 52 0 '+large+' 1 '+x2.toFixed(1)+' '+y2.toFixed(1)+' Z" fill="'+color+'" fill-opacity=".2" stroke="'+color+'" stroke-opacity=".65"/></svg>';
}

function preview(token,characters){
 const character=characters.find(c=>c.id===token.characterId),name=token.name?.trim()||character?.name||'Token',icon=tokenIconIds.has(token.icon)?token.icon:'auto';
 const portrait=icon==='auto'&&(token.portrait?.id||character?.portrait?.id),local=icon==='auto'&&token.portraitUrl;
 const symbol=tokenIconSvg(icon)||'<span class="token-preview-initial">'+esc(name[0]?.toUpperCase()||'✦')+'</span>';
 const hex=characterColorHex(token.color);
 const size=Math.max(1,Math.min(4,Number(token.size)||1));
 const cone=visionConeSvg(token.vision,hex);
 return '<div class="vtt-mini-map-stage token-preview-stage">'+cone+'<div class="token-editor-preview" style="--token-editor-color:'+hex+'" aria-hidden="true">'+symbol+(local?'<img alt="" src="'+esc(local)+'">':portrait?'<img alt="" hidden data-portrait="'+esc(portrait)+'">':'')+'</div><span class="token-stage-size">'+size+'×'+size+'</span></div>'+
  '<div class="token-preview-description"><strong>'+esc(name)+'</strong><span>'+esc(characterColors[token.color]?.name||characterColors.violet.name)+' · '+esc(tokenIcons[icon]?.label||(icon==='initial'?'Inicial do nome':local||token.portrait?'Retrato importado':portrait?'Retrato da ficha':'Inicial automática'))+'</span>'+
  (token.vision?.enabled?'<small class="muted">Visão: '+esc(token.vision.range||0)+' · '+esc(token.vision.angle||360)+'° · '+esc(token.vision.rotation||0)+'°</small>':'')+
  '</div>';
}

export function renderTokenPreview(token={},characters=[]){
 const color=characterColors[token.color]?token.color:'violet',icon=tokenIconIds.has(token.icon)?token.icon:'auto';
 return '<div class="token-preview-card" data-token-preview>'+preview({...token,color,icon},characters)+'</div>';
}

export function renderTokenAppearance(token={},characters=[],{includePreview=true}={}){
 const color=characterColors[token.color]?token.color:'violet',icon=tokenIconIds.has(token.icon)?token.icon:'auto';
 const choices=[['auto','Automático','<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 22v-3a8 8 0 0 1 16 0v3z"/></svg>'],['initial','Inicial','<span class="token-choice-initial">A</span>'],...Object.entries(tokenIcons).map(([id,item])=>[id,item.label,tokenIconSvg(id)])];
 return '<section class="token-appearance-editor" data-token-appearance data-token-portrait="'+esc(token.portrait?.id||'')+'">'+
  (includePreview?'<div class="token-preview-row" data-token-preview>'+preview({...token,color,icon},characters)+'</div>':'')+
  '<div class="forge-dropzone"><label><span>Importar retrato (PNG, JPG, WebP ou GIF até 3 MB)</span><input type="file" name="tokenPortrait" accept="image/png,image/jpeg,image/webp,image/gif"></label>'+(token.portrait?'<label class="check"><input type="checkbox" name="removePortrait"> Remover retrato importado</label>':'')+'</div>'+
  '<fieldset class="token-color-picker"><legend>Cor do token</legend><div class="token-color-grid">'+Object.entries(characterColors).map(([id,item])=>'<label class="token-color-choice" title="'+item.name+'"><input type="radio" name="color" value="'+id+'" '+(color===id?'checked':'')+'><span class="token-color-swatch" style="--choice-color:'+item.hex+'" aria-hidden="true"></span><span class="token-choice-sr">'+item.name+'</span></label>').join('')+'</div></fieldset>'+
  '<details class="studio-advanced"><summary>Símbolo do token (opcional · substitui retrato)</summary><div class="studio-advanced-body"><fieldset class="token-icon-picker"><div class="token-icon-grid">'+choices.map(([id,label,svg])=>'<label class="token-icon-choice" title="'+label+'"><input type="radio" name="icon" value="'+id+'" '+(icon===id?'checked':'')+'><span>'+svg+'<small>'+label+'</small></span></label>').join('')+'</div><a class="token-icon-credit" href="/FONT-AWESOME-LICENSE.txt" target="_blank" rel="noopener">Ícones Font Awesome · licença e créditos ↗</a></fieldset></div></details>'+
 '</section>';
}

export function updateTokenAppearance(container,characters=[]){
 const editor=container?.querySelector('[data-token-appearance]');if(!editor)return false;
 const read=name=>container.querySelector('[name="'+name+'"]')?.value||'';
 const checked=name=>Boolean(container.querySelector('[name="'+name+'"]')?.checked);
 const privateName=container.querySelector('[data-private-token-name]');
 if(privateName)privateName.hidden=Boolean(read('characterId'));
 const color=editor.querySelector('[name="color"]:checked')?.value||'violet',icon=editor.querySelector('[name="icon"]:checked')?.value||'auto';
 const file=container.querySelector('[name="tokenPortrait"]')?.files?.[0],removed=checked('removePortrait');
 let portraitUrl=file&&!removed?filePreviews.get(file):'';
 if(file&&!removed&&!portraitUrl&&file.size<=3*1024*1024&&['image/png','image/jpeg','image/webp','image/gif'].includes(file.type)){
  filePreviews.set(file,'pending');const reader=new FileReader();
  reader.onload=()=>{filePreviews.set(file,reader.result);if(container.querySelector('[name="tokenPortrait"]')?.files?.[0]===file)updateTokenAppearance(container,characters);};reader.readAsDataURL(file);
 }
 if(portraitUrl==='pending')portraitUrl='';
 const vision={enabled:checked('visionEnabled'),range:read('visionRange')||6,angle:read('visionAngle')||360,rotation:read('rotation')||0};
 const size=Number(read('size'))||1;
 const target=container.querySelector('[data-token-preview]')||editor.querySelector('[data-token-preview]');
 if(target)target.innerHTML=preview({name:read('name'),characterId:read('characterId'),color,icon,size,vision,portrait:!removed&&editor.dataset?.tokenPortrait?{id:editor.dataset.tokenPortrait}:null,portraitUrl},characters);
 return true;
}
