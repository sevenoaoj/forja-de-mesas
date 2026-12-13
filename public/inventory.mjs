import {inventoryKinds as kinds,readingKinds,canEquipKind} from '../model.mjs';
import {BAG_PRESETS,defaultBagConfig,defaultItemSize,itemSize,resolveBagLayout} from '../inventory-bag-model.mjs';

const readable=kind=>Object.hasOwn(readingKinds,kind)||kind==='custom';

// Miniatures use the same silhouette in the backpack and in the pickup dialog.
const itemArt={
 gear:'<path fill="#97613f" d="M33 27v-5q0-12 15-12t15 12v5h-7v-5q0-6-8-6t-8 6v5z"/><rect x="17" y="26" width="62" height="55" rx="10" fill="#af7951"/><path fill="#d1a277" d="M15 28q32-10 66 0l-4 21-29 9-29-9z"/><path fill="#624437" d="M29 47h8v25h-8zm30 0h8v25h-8z"/><path fill="#ecca84" d="M27 53h12v8H27zm30 0h12v8H57z"/>',
 weapon:'<path fill="#c9d8df" d="m32 57 40-43 12-3-3 15-41 39z"/><path stroke="#77939e" d="m38 59 37-39"/><path fill="#805348" d="m16 73 16-19 9 8-17 19z"/><path stroke="#daae7b" d="m22 69 7 4m-2-10 7 4"/><path fill="#dfb86d" d="m22 49 5-5 25 23-5 6zM12 76l5-6 12 11-5 6z"/>',
 armor:'<path fill="#8298ab" d="m22 24 15-8q11 12 22 0l15 8 10 19-15 8-5 27q-16 10-32 0l-5-27-15-8z"/><path fill="#c1ced4" d="m32 26 6-5q10 9 20 0l6 5 3 20-8 23-11 6-11-6-8-23z"/><path fill="#91a8b8" d="m48 40 18-9 1 15-8 23-11 6z"/><path d="m15 39 13 6m40 0 13-6m-46 33 13 6 13-6"/>',
 consumable:'<path fill="#c1a07d" d="m37 12 22 0-2 13H39z"/><path fill="#d0e9df" d="M35 24h26v7h-5v10c0 8 18 12 18 29 0 12-10 15-26 15s-26-3-26-15c0-17 18-21 18-29V31h-5z"/><path fill="#63ab94" d="M30 61q10-5 18 0t17 0q5 6 4 11-1 9-21 9t-21-9q-1-5 3-11z"/><path stroke="#fff8da" stroke-width="4" d="m33 55 7-7"/><circle cx="56" cy="69" r="3" fill="#bcdfbf" stroke="none"/>',
 treasure:'<path fill="#905d3d" d="M13 47q0-23 15-23h40q15 0 15 23v29l-35 6-35-6z"/><path fill="#bc824b" d="M14 47q0-21 14-21h40q14 0 14 21l-34 6z"/><path fill="#dfb962" d="m13 46 35 5 35-5v8l-35 6-35-6zM24 27l7-2-3 22-7-1zm42-2 7 2 3 19-7 1z"/><rect x="42" y="49" width="13" height="17" rx="3" fill="#f2d486"/><path d="M48 55v5"/>',
 quest:'<g transform="rotate(38 48 48)"><path fill="#c99e57" d="M44 40h8v37h12v8H44z"/><path fill="#e9c778" fill-rule="evenodd" d="M48 9c7 0 10 5 11 9 9 1 13 8 9 15-3 6-12 9-20 14-8-5-17-8-20-14-4-7 0-14 9-15 1-4 4-9 11-9zm0 9-7 10 7 10 7-10z"/><path stroke="#f9e1aa" d="M47 50v22"/></g>',
 note:'<g transform="rotate(-7 48 48)"><path fill="#f2d28a" d="M20 16h57v43L59 78H20z"/><path fill="#cba35f" d="M59 78V59h18"/><path d="m31 34 32-2m-31 12 22-1m-21 10 15-1"/></g>',
 letter:'<path fill="#e1c49e" d="M9 29h78v49H9z"/><path d="m10 77 28-25m48 25L59 52"/><path fill="#f7e2bf" d="m9 29 39 31 39-31z"/><circle cx="48" cy="58" r="9" fill="#984744"/><path stroke="#edbe94" d="m45 58 3-4 3 4-3 4z"/>',
 bookPage:'<path fill="#a87e4d" d="M10 21q18-8 38 0 20-8 38 0v54q-18-6-38 1-20-7-38-1z"/><path fill="#eee0b9" d="M14 17q18-5 34 3 16-8 34-3v53q-18-4-34 3-16-7-34-3z"/><path d="M48 21v51M22 31l18 2m-18 8 18 2m16-10 17-2m-17 12 17-2"/><path fill="#973b43" d="M62 17v24l4-5 4 4V16"/>',
 diaryPage:'<rect x="22" y="12" width="55" height="72" rx="4" fill="#70503d"/><path fill="#e7d5b4" d="M28 15h45v64H28z"/><path d="M35 29h28m-28 10h26m-26 10h20m-20 10h25M18 24h11m-11 15h11m-11 15h11m-11 15h11"/>',
 phone:'<rect x="27" y="7" width="43" height="82" rx="9" fill="#23313e"/><rect x="31" y="16" width="35" height="61" rx="3" fill="#416a75"/><path fill="#d6eae5" d="M35 26h23v11H41l-6 4z"/><path fill="#96cebb" d="M43 47h19v15l-5-4H43z"/><path stroke="#abc4c8" d="M44 82h10"/>',
 photo:'<g transform="rotate(7 48 48)"><path fill="#f2eade" d="M17 12h63v73H17z"/><path fill="#82989e" d="M22 18h53v48H22z"/><circle cx="61" cy="31" r="6" fill="#f4d29d"/><path fill="#425850" d="m22 60 18-22 12 16 7-8 16 16v4H22z"/><path d="m31 75 29-1"/></g>',
 record:'<path fill="#b68e59" d="M9 28h29l6 6h43v44H9z"/><path fill="#f0e7d6" d="M19 19h53v49H19z"/><path d="M27 30h33m-33 8h25"/><path fill="#d6b582" d="m9 44 77-2-4 37H14z"/><path fill="#f4e4c4" d="M21 53h31v10H21z"/>',
 custom:'<path fill="currentColor" d="m13 48 36-35 28 2 3 29-37 37z"/><circle cx="65" cy="29" r="4" fill="#352e32"/><path d="m28 49 17 17m-11-24 16 16"/>'
};

const forgeArchetypes=[
 {id:'weapon',label:'⚔ Arma',kind:'weapon',w:1,h:3,accent:'#f59e0b',rarity:'Comum',weight:1.5},
 {id:'consumable',label:'🧪 Poção',kind:'consumable',w:1,h:1,accent:'#34d399',rarity:'Comum',weight:0.3,usesPerUnit:1},
 {id:'armor',label:'🛡 Armadura',kind:'armor',w:2,h:3,accent:'#60a5fa',rarity:'Incomum',weight:6},
 {id:'gear',label:'🎒 Equipamento',kind:'gear',w:2,h:2,accent:'#dfbb73',rarity:'Comum',weight:1},
 {id:'letter',label:'📜 Pista / Carta',kind:'letter',w:1,h:2,accent:'#f472b6',rarity:'Pista',weight:0.1},
 {id:'phone',label:'📱 Celular',kind:'phone',w:1,h:2,accent:'#38bdf8',rarity:'Pista',weight:0.2},
 {id:'treasure',label:'💎 Tesouro',kind:'treasure',w:1,h:1,accent:'#fbbf24',rarity:'Raro',weight:0.2}
];

const rarityPills=[
 {label:'Comum',color:'#cbd5e1'},
 {label:'Incomum',color:'#34d399'},
 {label:'Raro',color:'#60a5fa'},
 {label:'Muito raro',color:'#c084fc'},
 {label:'Lendário',color:'#fbbf24'},
 {label:'Pista',color:'#f472b6'}
];

const sizePresets=[
 {w:1,h:1,label:'1×1'},
 {w:1,h:2,label:'1×2'},
 {w:2,h:1,label:'2×1'},
 {w:2,h:2,label:'2×2'},
 {w:1,h:3,label:'1×3'},
 {w:2,h:3,label:'2×3'},
 {w:3,h:2,label:'3×2'}
];

const catalogFilters=[
 {id:'all',label:'Todos'},
 {id:'weapon',label:'Armas'},
 {id:'armor',label:'Armaduras'},
 {id:'consumable',label:'Consumíveis'},
 {id:'gear',label:'Equipamentos'},
 {id:'reading',label:'Documentos & Pistas'},
 {id:'treasure',label:'Tesouros & Missão'}
];

export function itemIcon(kind){
 return Object.hasOwn(itemArt,kind)?'<svg class="document-miniature" viewBox="0 0 96 96" aria-hidden="true" fill="none" stroke="#443b34" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">'+itemArt[kind]+'</svg>':'◇';
}

export function updateReadingFields(form){
 const kind=form.elements.kind.value;
 const reading=form.querySelector('[data-item-reading]');
 if(reading){reading.hidden=!readable(kind);if(readable(kind)&&reading.tagName==='DETAILS')reading.open=true;}
 const cat=form.querySelector('[data-item-category]');
 if(cat)cat.hidden=kind!=='custom';
 if(form.elements.categoryName)form.elements.categoryName.required=kind==='custom';
 const phone=form.querySelector('[data-phone-help]');
 if(phone)phone.hidden=kind!=='phone';
 const usesBox=form.querySelector('[data-item-uses-field]');
 if(usesBox){
  usesBox.hidden=kind!=='consumable';
  if(form.elements.usesPerUnit)form.elements.usesPerUnit.disabled=kind!=='consumable';
 }
 updateForgePreview(form);
}

export function updateForgePreview(form){
 const preview=form?.querySelector?.('[data-forge-preview]');
 if(!preview)return;
 const name=(form.elements.name?.value||'').trim()||'Novo item';
 const kind=form.elements.kind?.value||'gear';
 const rarity=(form.elements.rarity?.value||'').trim();
 const accent=itemAccent({accent:form.elements.accent?.value});
 const w=Math.max(1,Math.min(4,Number(form.elements.sizeW?.value)||defaultItemSize(kind).w));
 const h=Math.max(1,Math.min(4,Number(form.elements.sizeH?.value)||defaultItemSize(kind).h));
 const desc=(form.elements.description?.value||'').trim()||'A descrição do item aparecerá aqui para o jogador.';
 const catLabel=kind==='custom'?(form.elements.categoryName?.value||'Personalizado'):(kinds[kind]||kind);
 const theme=itemTheme({accent});
 preview.setAttribute('style',theme);
 const tile=preview.querySelector('[data-forge-tile]');
 if(tile){
  tile.style.setProperty('--tile-w',String(w));
  tile.style.setProperty('--tile-h',String(h));
  tile.setAttribute('style',theme+';--tile-w:'+w+';--tile-h:'+h);
  const label=tile.querySelector('[data-forge-tile-name]');if(label)label.textContent=name;
  const dim=tile.querySelector('[data-forge-tile-dim]');if(dim)dim.textContent=w+'×'+h;
  const art=tile.querySelector('[data-forge-tile-art]');
  if(art&&!art.dataset.customImage)art.innerHTML=itemIcon(kind);
 }
 const cardName=preview.querySelector('[data-forge-card-name]');if(cardName)cardName.textContent=name;
 const cardCat=preview.querySelector('[data-forge-card-cat]');if(cardCat)cardCat.textContent=catLabel+(rarity?' · '+rarity:'');
 const cardDesc=preview.querySelector('[data-forge-card-desc]');if(cardDesc)cardDesc.textContent=desc;
 const cardArt=preview.querySelector('[data-forge-card-art]');
 if(cardArt&&!cardArt.dataset.customImage)cardArt.innerHTML=itemIcon(kind);
 const dimOut=form.querySelector('[data-forge-size-label]');if(dimOut)dimOut.textContent=w+' × '+h+' espaço'+(w*h>1?'s':'');
 for(const btn of form.querySelectorAll('[data-forge-size]')){
  const active=Number(btn.dataset.w)===w&&Number(btn.dataset.h)===h;
  btn.classList.toggle('primary',active);btn.classList.toggle('ghost',!active);
 }
}

const photoSource=value=>typeof value==='string'&&/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(value);
function phoneReader(e,esc){
 const photos=(e.photos||[]).filter(p=>photoSource(p?.src));
 const thumb=(photo,i)=>'<button type="button" class="phone-thumb" data-phone-photo="'+i+'" aria-label="Ampliar '+esc(photo.name)+'"><img loading="lazy" alt="'+esc(photo.name)+'" src="'+photo.src+'"></button>';
 const chats=new Map();
 for(const block of (e.content||'').split(/\r?\n\s*\r?\n/).filter(Boolean)){
   const [first,...lines]=block.split(/\r?\n/),contact=lines.length?first:'Mensagens';
   if(!chats.has(contact))chats.set(contact,[]);
   const bubbles=chats.get(contact);
   for(const line of lines.length?lines:[first]){
     const outgoing=line.startsWith('>'),message=outgoing?line.slice(1).trim():line;
     const index=photos.findIndex(p=>message==='[foto:'+p.name+']');
     bubbles.push('<div class="phone-bubble '+(outgoing?'sent':'')+'">'+(index>=0?thumb(photos[index],index):esc(message))+'</div>');
   }
 }
 const apps='<nav aria-label="Aplicativos"><button type="button" data-phone-app="messages" aria-pressed="true">Mensagens</button><button type="button" data-phone-app="photos" aria-pressed="false">Fotos · '+photos.length+'</button></nav>';
 return '<section data-document="phone" class="item-reading reading-phone"><h4>'+esc(e.origin||e.name)+'</h4>'+apps+'<div data-phone-screen="messages">'+([...chats].map(([name,lines])=>'<details><summary>'+esc(name)+'</summary>'+lines.join('')+'</details>').join('')||'<p>Nenhuma conversa.</p>')+'</div><div data-phone-screen="photos" hidden><div class="phone-gallery">'+(photos.map(thumb).join('')||'<p>Nenhuma foto.</p>')+'</div></div><div data-phone-viewer hidden><button type="button" data-phone-back>‹ Voltar</button><img alt=""><p></p></div></section>';
}
export function phoneClick(target){
 const phone=target.closest('.reading-phone');if(!phone)return;
 const button=target.closest('button');if(!button)return;
 const viewer=phone.querySelector('[data-phone-viewer]'),nav=phone.querySelector('nav');
 if(button.hasAttribute('data-phone-photo')){
   const image=button.querySelector('img');viewer.querySelector('img').src=image.src;viewer.querySelector('img').alt=image.alt;viewer.querySelector('p').textContent=image.alt;
   phone.querySelector('[data-phone-screen]:not([hidden])').hidden=true;nav.hidden=true;viewer.hidden=false;viewer.querySelector('button').focus();return;
 }
 const app=button.dataset.phoneApp||nav.querySelector('[aria-pressed=true]').dataset.phoneApp;
 viewer.hidden=true;nav.hidden=false;
 for(const tab of nav.querySelectorAll('button'))tab.setAttribute('aria-pressed',String(tab.dataset.phoneApp===app));
 for(const screen of phone.querySelectorAll('[data-phone-screen]'))screen.hidden=screen.dataset.phoneScreen!==app;
 if(button.hasAttribute('data-phone-back'))nav.querySelector('[aria-pressed=true]').focus();
}
export async function preparePhonePhotos(form,item){
 const existing=(item?.photos||[]).filter((_,i)=>!form.querySelector('[data-remove-photo="'+i+'"]')?.checked);
 const files=[...form.elements.phoneFiles.files];
 if(existing.length+files.length>6)throw new Error('Escolha até seis fotos por celular.');
 for(const file of files){
   if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>12*1024*1024)throw new Error('Use fotos PNG, JPG ou WebP de até 12 MB.');
   if(existing.some(p=>p.name===file.name))throw new Error('Escolha fotos com nomes diferentes.');
   const image=await createImageBitmap(file);
   try{
     const canvas=document.createElement('canvas');let scale=Math.min(1,960/Math.max(image.width,image.height)),src;
     do{canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);src=canvas.toDataURL('image/jpeg',.8);scale*=.8;}while(src.length>150000);
     existing.push({name:file.name,src});
   }finally{image.close();}
 }
 return existing;
}
function readingCard(e,esc){
 if(e.kind==='phone')return phoneReader(e,esc);
 if(!readable(e.kind)||!e.content&&!e.origin)return '';
 return '<section data-document="'+esc(e.kind)+'" class="item-reading '+(e.kind==='diaryPage'?'reading-diary':'reading-paper')+'"><h4>'+esc(e.categoryName||kinds[e.kind])+'</h4>'+(e.origin?'<small>'+esc(e.origin)+'</small>':'')+'<p>'+esc(e.content||'')+'</p></section>';
}

const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const hidden=(e,esc)=>'<input type="hidden" name="id" value="'+esc(e?.id||'')+'"><input type="hidden" name="version" value="'+(e?.version||0)+'">';
export const itemAccent=e=>/^#[0-9a-f]{6}$/i.test(e?.accent||'')?e.accent.toLowerCase():'#dfbb73';
export function itemTheme(e){const color=itemAccent(e);return '--item-accent:'+color+';--item-glow:'+[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)).join(',');}
export function updateItemAccent(root){
 const picker=root.querySelector('[data-item-accent]'),preview=root.querySelector('[data-item-accent-preview]');
 if(picker&&preview)preview.setAttribute('style',itemTheme({accent:picker.value}));
 const form=root.tagName==='FORM'?root:root.querySelector?.('form');
 if(form)updateForgePreview(form);
}
export const itemPortrait=(e,esc)=>e.portrait&&typeof e.portrait==='object'&&e.portrait.id?'<img class="item-portrait" hidden data-portrait="'+esc(e.portrait.id)+'" alt="Retrato de '+esc(e.name)+'">':/^https?:\/\//i.test(e.portrait||'')?'<img class="item-portrait" src="'+esc(e.portrait)+'" alt="Retrato de '+esc(e.name)+'" loading="lazy" referrerpolicy="no-referrer">':'<div class="item-portrait item-placeholder" aria-hidden="true">'+itemIcon(e.kind)+'</div>';
export function itemIdentity(e,ui){const {esc}=ui;return '<header class="item-identity" '+(readable(e.kind)?'data-document="'+esc(e.kind)+'" ':'')+'style="'+itemTheme(e)+'"><div class="item-art">'+itemPortrait(e,esc)+'</div><p class="item-category">'+esc(e.categoryName||kinds[e.kind]||e.kind||'Item')+(e.rarity?' <span aria-hidden="true">·</span> '+esc(e.rarity):'')+'</p><h3 class="item-name">'+esc(e.name)+'</h3></header>';}

function usageBar(e,ui,controls=false,restore=false){
 if(e.kind!=='consumable')return '';
 const max=(e.usesPerUnit??1)*(e.quantity??1),value=Number(e.uses??max);
 const control=(delta,label,disabled)=>'<button type="button" class="btn small '+(delta<0?'primary':'')+'" data-act="itemUse" data-id="'+ui.esc(e.id)+'" data-version="'+ui.esc(e.version)+'" data-delta="'+delta+'" aria-label="'+label+' · '+ui.esc(e.name)+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
 return '<div class="item-uses"><span>'+(value?'Usos disponíveis':'Esgotado')+' <strong>'+value+' / '+max+'</strong></span><div><progress aria-label="Usos disponíveis" max="'+(max||1)+'" value="'+value+'"></progress></div>'+
   (controls?'<div class="actions">'+control(-1,'Consumir 1 uso',value<=0)+(restore?control(1,'Restaurar 1 uso',value>=max):'')+'</div>':'')+'</div>';
}

function equipControl(e,row,{esc}){
 if(!canEquipKind(e.kind)||!e.characterId||(!row.master&&row.characterId!==e.characterId)||(!e.quantity&&!e.equipped))return '';
 const label=e.equipped?'Desequipar':'Equipar';
 return '<button type="button" class="btn small" data-act="itemEquip" data-id="'+esc(e.id)+'" data-version="'+esc(e.version)+'" data-equip="'+(!e.equipped)+'" aria-label="'+label+' '+esc(e.name)+'">'+label+'</button>';
}

function bagConfigControls(character,row,ui){
 if(!row.master)return '';
 const {esc}=ui;
 const cfg=defaultBagConfig(character,row.state);
 const currentKey=cfg.unlimited?'unlimited':Object.values(BAG_PRESETS).find(p=>!p.unlimited&&p.cols===cfg.cols&&p.rows===cfg.rows)?.id||'standard';
 return '<details class="bag-gm-config"><summary class="btn small ghost">⚙ Mochila</summary><div class="bag-gm-config-body">'+
  '<p class="muted">Defina se a mochila tem limite de espaços ou expande livremente.</p>'+
  '<div class="bag-preset-list">'+Object.values(BAG_PRESETS).map(p=>
   '<button type="button" class="btn small '+(currentKey===p.id?'primary':'ghost')+'" data-act="bagGridConfig" data-id="'+esc(character?.id||'')+'" data-cols="'+p.cols+'" data-rows="'+p.rows+'" data-unlimited="'+p.unlimited+'">'+esc(p.label)+'</button>'
  ).join('')+'</div>'+
  (character?'<button type="button" class="btn small ghost" data-act="bagGridConfig" data-id="" data-cols="'+cfg.cols+'" data-rows="'+cfg.rows+'" data-unlimited="'+cfg.unlimited+'">Aplicar este padrão à campanha</button>':'')+
 '</div></details>';
}

function bagItemTile(entry,row,ui,{x,y,w,h,rotated,inOverflow=false}){
 const {esc}=ui;
 const canMove=Boolean(row.master||row.characterId===entry.characterId);
 const canEq=canEquipKind(entry.kind)&&entry.quantity>0;
 const maxUses=entry.kind==='consumable'?(entry.usesPerUnit??1)*(entry.quantity??1):0;
 const uses=entry.kind==='consumable'?Number(entry.uses??maxUses):0;
 const pct=maxUses?Math.round((uses/maxUses)*100):0;
 const base=itemSize(entry);
 const canRotate=canMove&&!inOverflow&&base.w!==base.h;
 const style=itemTheme(entry)+(inOverflow?'':';grid-column:'+(x+1)+' / span '+w+';grid-row:'+(y+1)+' / span '+h);
 const tooltip=[entry.name,entry.rarity,entry.weight?(entry.weight*entry.quantity).toLocaleString('pt-BR')+' kg':'',entry.properties].filter(Boolean).join(' · ');
 return '<div class="bag-item'+(inOverflow?' is-overflow':'')+(rotated?' is-rotated':'')+'" data-bag-item="'+esc(entry.id)+'" data-bag-equipable="'+canEq+'" tabindex="0" role="button" aria-label="'+esc(entry.name)+'" title="'+esc(tooltip)+'" style="'+style+'">'+
  '<div class="bag-item-art">'+itemPortrait(entry,esc)+'</div>'+
  '<span class="bag-item-name">'+esc(entry.name)+'</span>'+
  (entry.quantity>1?'<span class="bag-item-qty">×'+esc(entry.quantity)+'</span>':'')+
  (entry.kind==='consumable'?'<span class="bag-item-uses" title="'+uses+'/'+maxUses+' usos"><i style="width:'+pct+'%"></i></span>':'')+
  (canRotate?'<button type="button" class="bag-rotate-btn" data-bag-rotate="'+esc(entry.id)+'" title="Girar item (R)" aria-label="Girar '+esc(entry.name)+'">↻</button>':'')+
 '</div>';
}

export function renderBackpack(character,items,row,ui,view={}){
 const {esc}=ui;
 const canManage=Boolean(row.master||row.characterId===character.id);
 const config=defaultBagConfig(character,row.state);
 const equipped=items.filter(e=>e.equipped);
 const stored=items.filter(e=>!e.equipped);
 const consumables=items.filter(e=>e.kind==='consumable');
 const layout=resolveBagLayout(stored,config);
 const totalWeight=items.reduce((n,e)=>n+e.quantity*e.weight,0);
 const totalUnits=items.reduce((n,e)=>n+e.quantity,0);
 const mode=view.mode==='list'?'list':'bag';

 const headerBar='<div class="bag-topbar">'+
  '<div class="bag-stats">'+
   '<span class="bag-stat-pill"><strong>'+totalWeight.toLocaleString('pt-BR')+' kg</strong></span>'+
   '<span class="bag-stat-pill">'+(config.unlimited?'<strong>'+layout.usedCells+'</strong> espaços · Sem limite':'<strong>'+layout.usedCells+'/'+layout.totalCells+'</strong> espaços')+'</span>'+
   '<span class="bag-stat-pill muted">'+totalUnits+' un.</span>'+
  '</div>'+
  '<div class="bag-topbar-actions">'+
   (mode==='bag'&&canManage&&stored.length?'<button type="button" class="btn small ghost" data-bag-autopack="'+esc(character.id)+'" title="Organizar todos os itens automaticamente">✨ Auto-organizar</button>':'')+
   bagConfigControls(character,row,ui)+
   '<span class="bag-view-switch">'+
    '<button type="button" class="btn small '+(mode==='bag'?'primary':'ghost')+'" data-act="inventoryViewMode" data-id="bag" aria-pressed="'+(mode==='bag')+'">🎒 Mochila</button>'+
    '<button type="button" class="btn small '+(mode==='list'?'primary':'ghost')+'" data-act="inventoryViewMode" data-id="list" aria-pressed="'+(mode==='list')+'">☰ Lista</button>'+
   '</span>'+
  '</div>'+
 '</div>';

 if(mode==='list'){
  return headerBar+inventoryCards(items,row,ui);
 }

 const cells=Array.from({length:layout.cols*layout.rows},(_,i)=>
  '<div class="bag-cell" aria-hidden="true" style="grid-column:'+((i%layout.cols)+1)+';grid-row:'+(Math.floor(i/layout.cols)+1)+'"></div>'
 ).join('');

 const equippedMarkup=equipped.length
  ?'<ul class="bag-worn-list">'+equipped.map(e=>
    '<li style="'+itemTheme(e)+'"><button type="button" class="worn-item" data-act="itemOpen" data-id="'+esc(e.id)+'">'+itemPortrait(e,esc)+'<span><strong>'+esc(e.name)+'</strong><small>'+esc(e.categoryName||kinds[e.kind])+'</small></span></button>'+equipControl(e,row,ui)+'</li>'
   ).join('')+'</ul>'
  :'<p class="bag-drop-hint">Arraste armas, armaduras ou equipamentos para cá para equipar.</p>';

 const quickBelt=consumables.length
  ?'<section class="bag-side-panel"><h3>Cinto rápido <small>'+consumables.length+'</small></h3><ul class="bag-belt-list">'+consumables.map(e=>{
    const max=(e.usesPerUnit??1)*(e.quantity??1),val=Number(e.uses??max);
    return '<li style="'+itemTheme(e)+'"><button type="button" class="bag-belt-open" data-act="itemOpen" data-id="'+esc(e.id)+'"><strong>'+esc(e.name)+'</strong><small>'+val+'/'+max+' usos</small></button>'+(canManage?'<button type="button" class="btn small primary" data-act="itemUse" data-id="'+esc(e.id)+'" data-version="'+esc(e.version)+'" data-delta="-1" aria-label="Consumir 1 uso · '+esc(e.name)+'" '+(val<=0?'disabled':'')+'>−1</button>':'')+'</li>';
   }).join('')+'</ul></section>'
  :'';

 const overflowMarkup=layout.overflow.length
  ?'<section class="bag-overflow" data-bag-overflow><h4>Fora da mochila / A guardar <small>'+layout.overflow.length+'</small></h4><p class="muted">Sem espaço livre na grade. Arraste para a mochila quando liberar espaço ou use Auto-organizar.</p><div class="bag-overflow-items">'+
    layout.overflow.map(e=>bagItemTile(e,row,ui,{x:0,y:0,w:1,h:1,rotated:false,inOverflow:true})).join('')+
   '</div></section>'
  :'';

 return headerBar+'<div class="bag-shell" data-bag-shell data-bag-character="'+esc(character.id)+'">'+
  '<aside class="bag-sidebar">'+
   '<section class="bag-side-panel bag-equip-zone" data-bag-equip-zone><h3>Equipados <small>'+equipped.length+'</small></h3>'+equippedMarkup+'</section>'+
   quickBelt+
  '</aside>'+
  '<div class="bag-main">'+
   '<div class="bag-grid-frame">'+
    '<div class="bag-grid-hint"><span>Arraste para organizar · Tecla <strong>R</strong> gira · Clique para abrir</span><span>'+layout.cols+'×'+layout.rows+(config.unlimited?' (expansível)':'')+'</span></div>'+
    '<div class="bag-grid" data-bag-grid data-bag-cols="'+layout.cols+'" data-bag-rows="'+layout.rows+'" style="--bag-cols:'+layout.cols+';--bag-rows:'+layout.rows+'">'+
     cells+
     layout.placed.map(p=>bagItemTile(p.item,row,ui,p)).join('')+
    '</div>'+
   '</div>'+
   overflowMarkup+
  '</div>'+
 '</div>';
}

export function inventoryCards(items,row,ui){
 if(!items.length||items.every(e=>!e.characterId))return storedItemCards(items,row,ui);
 const equipped=items.filter(e=>e.equipped),consumables=items.filter(e=>e.kind==='consumable'),stored=items.filter(e=>!e.equipped&&e.kind!=='consumable');
 const worn=equipped.map(e=>{
   const owner=row.master?row.state.characters?.find(c=>c.id===e.characterId)?.name:'';
   return '<li style="'+itemTheme(e)+'"><button type="button" class="worn-item" data-act="itemOpen" data-id="'+ui.esc(e.id)+'">'+itemPortrait(e,ui.esc)+'<span><strong>'+ui.esc(e.name)+'</strong><small>'+ui.esc([owner,e.categoryName||kinds[e.kind]].filter(Boolean).join(' · '))+'</small></span></button>'+equipControl(e,row,ui)+'</li>';
 }).join('');
 return '<section class="worn-section"><h3>Equipados <small>'+equipped.length+'</small></h3>'+(worn?'<ul>'+worn+'</ul>':'<p class="muted">Nenhum item equipado nesta seleção.</p>')+'</section>'+
   (consumables.length?'<h3 class="pack-heading">Consumíveis <small>'+consumables.length+'</small></h3>'+storedItemCards(consumables,row,ui):'')+
   (stored.length?'<h3 class="pack-heading">Na mochila <small>'+stored.length+'</small></h3>'+storedItemCards(stored,row,ui):'');
}

function storedItemCards(items,row,ui){
 const {esc,button}=ui;
 return '<div class="inventory-grid">'+(items.length?items.map(e=>{
  const sz=itemSize(e);
  return '<article class="panel item-card" style="'+itemTheme(e)+'">'+
   '<span class="item-size-tag" title="Espaço na mochila">'+sz.w+'×'+sz.h+'</span>'+
   itemIdentity(e,ui)+
   usageBar(e,ui,!!e.characterId&&(row.master||row.characterId===e.characterId))+
   '<p class="item-excerpt">'+esc(e.description||'Este item ainda não tem descrição.')+'</p>'+
   '<div class="item-card-footer"><p class="item-stock">'+(!e.characterId?'Catálogo do mestre':'<strong>'+esc(e.quantity)+' un.</strong> · '+(e.weight*e.quantity).toLocaleString('pt-BR')+' kg'+(e.equipped?' · <span class="item-equipped">Equipado</span>':''))+'</p>'+
   '<div class="actions">'+equipControl(e,row,ui)+button('Abrir','itemOpen','small','',e.id)+
    (row.master&&!e.characterId?button('Entregar','itemGrant','small primary','',e.id)+button('Mesa','lootPlace','small','',e.id)+button('Duplicar','itemDuplicate','small ghost','',e.id):'')+
   '</div></div></article>';
 }).join(''):'<p class="panel muted">Nenhum item aqui. '+(row.master?'Forje um item no catálogo e entregue a uma ficha.':'O mestre pode entregar itens à sua ficha.')+'</p>')+'</div>';
}

function matchesKindFilter(item,filter){
 if(!filter||filter==='all')return true;
 if(filter==='reading')return readable(item.kind);
 if(filter==='treasure')return item.kind==='treasure'||item.kind==='quest';
 return item.kind===filter;
}

export function renderInventory(row,ui,view={}){
 const {esc,head,button}=ui;
 const options=(row.state.characters||[]).filter(c=>row.master||c.access==='full');
 const defaultScope=row.master?'catalog':(options.length===1?options[0].id:'all');
 const scope=view.scope||defaultScope;
 const kindFilter=view.kind||'all';
 const selectedCharacter=scope!=='catalog'&&scope!=='all'?options.find(c=>c.id===scope):null;

 let items=(row.state.inventory||[])
  .filter(e=>scope==='catalog'?!e.characterId:scope==='all'?!!e.characterId:e.characterId===scope)
  .filter(e=>matchesKindFilter(e,kindFilter))
  .filter(e=>norm([e.name,e.description,e.properties,e.categoryName||kinds[e.kind],e.origin].join(' ')).includes(norm(view.query)));

 const filterChips=scope==='catalog'
  ?'<div class="catalog-filter-chips" role="group" aria-label="Filtrar por categoria">'+catalogFilters.map(f=>
    '<button type="button" class="btn small '+(kindFilter===f.id?'primary':'ghost')+'" data-act="inventoryKindFilter" data-id="'+f.id+'">'+esc(f.label)+'</button>'
   ).join('')+'</div>'
  :'';

 const body=selectedCharacter&&!view.query
  ?renderBackpack(selectedCharacter,items,row,ui,view)
  :inventoryCards(items,row,ui);

 return head('Inventário',row.master?'Forje itens rapidamente no catálogo e organize a mochila de cada personagem.':'Organize sua mochila, equipe itens e acompanhe consumíveis.',row.master?button('Forjar item','itemEdit','primary','plus'):'')+
  '<div class="journal-toolbar"><label>Buscar item<input type="search" data-inventory-search value="'+esc(view.query||'')+'" placeholder="Nome, descrição ou propriedades"></label>'+
  '<label>Inventário<select data-inventory-scope>'+(row.master?'<option value="catalog" '+(scope==='catalog'?'selected':'')+'>Catálogo do mestre</option>':'')+'<option value="all" '+(scope==='all'?'selected':'')+'>Todos os itens nas fichas</option>'+options.map(c=>'<option value="'+esc(c.id)+'" '+(scope===c.id?'selected':'')+'>'+esc(c.name)+(c.hidden?' · oculta':'')+'</option>').join('')+'</select></label>'+
  (row.master&&scope==='catalog'?bagConfigControls(null,row,ui):'')+
  '</div>'+filterChips+'<div data-inventory-results>'+body+'</div>';
}

export function sheetInventory(character,row,ui,view={}){
 const items=(row.state.inventory||[]).filter(e=>e.characterId===character.id);
 return '<section class="panel sheet-inventory"><header><h2>Mochila & Equipamentos</h2>'+ui.button('Abrir tela cheia do inventário','inventoryForSheet','small ghost','',character.id)+'</header>'+
  renderBackpack(character,items,row,ui,view)+'</section>';
}

export function itemEditor(e,row,ui){
 const {esc,input,area,select,submit}=ui;
 const kind=e?.kind||'gear';
 const sz=itemSize(e||{kind});
 const accent=itemAccent(e);
 const characters=row.state?.characters||[];
 const canQuickGrant=!e?.id&&!e?.characterId&&characters.length>0;

 const archetypeBar=!e?.id
  ?'<div class="forge-archetypes"><span class="forge-label">Começo rápido</span><div class="forge-chip-row">'+forgeArchetypes.map(a=>
    '<button type="button" class="btn small ghost" data-forge-archetype="'+a.id+'" data-kind="'+a.kind+'" data-w="'+a.w+'" data-h="'+a.h+'" data-accent="'+a.accent+'" data-rarity="'+esc(a.rarity)+'" data-weight="'+a.weight+'"'+(a.usesPerUnit?' data-uses="'+a.usesPerUnit+'"':'')+'>'+esc(a.label)+'</button>'
   ).join('')+'</div></div>'
  :'';

 const rarityBar='<div class="forge-rarity-row"><span class="forge-label">Raridade & cor</span><div class="forge-chip-row">'+rarityPills.map(r=>
  '<button type="button" class="btn small ghost forge-rarity-pill" data-forge-rarity="'+esc(r.label)+'" data-color="'+r.color+'" style="--pill-color:'+r.color+'"><i></i>'+esc(r.label)+'</button>'
 ).join('')+'</div></div>';

 const sizePicker='<div class="forge-size-picker"><div class="forge-size-head"><span class="forge-label">Tamanho na mochila</span><strong data-forge-size-label>'+sz.w+' × '+sz.h+' espaço'+(sz.w*sz.h>1?'s':'')+'</strong></div>'+
  '<input type="hidden" name="sizeW" value="'+sz.w+'"><input type="hidden" name="sizeH" value="'+sz.h+'">'+
  '<div class="forge-chip-row">'+sizePresets.map(p=>
   '<button type="button" class="btn small '+(sz.w===p.w&&sz.h===p.h?'primary':'ghost')+'" data-forge-size data-w="'+p.w+'" data-h="'+p.h+'">'+p.label+'</button>'
  ).join('')+'</div></div>';

 const previewPanel='<aside class="forge-preview" data-forge-preview style="'+itemTheme({accent})+'">'+
  '<div class="forge-preview-block"><h4>Na mochila</h4><div class="forge-bag-stage"><div class="forge-bag-tile" data-forge-tile style="'+itemTheme({accent})+';--tile-w:'+sz.w+';--tile-h:'+sz.h+'"><div class="forge-tile-art" data-forge-tile-art>'+(e?.portrait?itemPortrait(e,esc):itemIcon(kind))+'</div><span data-forge-tile-name>'+esc(e?.name||'Novo item')+'</span><small data-forge-tile-dim>'+sz.w+'×'+sz.h+'</small></div></div></div>'+
  '<div class="forge-preview-block"><h4>Cartão do jogador</h4><div class="forge-card-mock"><div class="forge-card-art" data-forge-card-art>'+(e?.portrait?itemPortrait(e,esc):itemIcon(kind))+'</div><p class="item-category" data-forge-card-cat>'+esc(e?.categoryName||kinds[kind]||kind)+(e?.rarity?' · '+esc(e.rarity):'')+'</p><h3 class="item-name" data-forge-card-name>'+esc(e?.name||'Novo item')+'</h3><p class="muted" data-forge-card-desc>'+esc(e?.description||'A descrição do item aparecerá aqui para o jogador.')+'</p></div></div>'+
 '</aside>';

 return hidden(e,esc)+archetypeBar+
  '<div class="forge-layout">'+
   '<div class="forge-fields">'+
    '<div class="forge-row-main">'+input('name','Nome do item',e?.name||'','text','required maxlength="120" placeholder="Ex.: Espada Longa, Poção de Cura, Carta Selada"')+select('kind','Categoria',kinds,kind)+'</div>'+
    rarityBar+
    '<div class="form-grid forge-meta-grid">'+
     input('rarity','Raridade',e?.rarity||'','text','maxlength="80" placeholder="Comum, Raro..."')+
     '<label class="forge-color-field">Cor de destaque<div class="forge-color-wrap"><input type="color" name="accent" data-item-accent value="'+accent+'"><span class="item-accent-preview" data-item-accent-preview style="'+itemTheme({accent})+'">Prévia</span></div></label>'+
     input('weight','Peso (kg)',e?.weight||0,'number','min="0" max="1000000" step="0.001" required')+
     input('value','Valor',e?.value||'','text','maxlength="120" placeholder="Ex.: 50 PO"')+
     '<div data-item-uses-field '+(kind==='consumable'?'':'hidden')+'>'+input('usesPerUnit','Usos por unidade',e?.usesPerUnit??1,'number','min="1" max="9999" step="1" required '+(kind==='consumable'?'':'disabled'))+'</div>'+
    '</div>'+
    sizePicker+
    '<div data-item-category '+(kind==='custom'?'':'hidden')+'>'+input('categoryName','Nome da categoria personalizada',e?.categoryName||'','text','maxlength="60" list="known-item-categories"')+'<datalist id="known-item-categories">'+[...new Set((row.state.inventory||[]).filter(i=>i.kind==='custom'&&i.categoryName).map(i=>i.categoryName))].map(label=>'<option value="'+esc(label)+'"></option>').join('')+'</datalist></div>'+
    '<div class="forge-dropzone"><label><span>Arte do item (opcional · PNG, JPG, WebP ou GIF até 3 MB)</span><input type="file" name="portraitFile" accept="image/png,image/jpeg,image/webp,image/gif" data-forge-file></label>'+(e?.portrait?'<label class="check"><input type="checkbox" name="removePortrait"> Remover imagem atual</label>':'')+'</div>'+
    area('description','Descrição para o jogador',e?.description||'','rows="3" maxlength="8000" placeholder="Aparência, história ou sensação do item..."')+
    area('properties','Propriedades, dano e regras',e?.properties||'','rows="2" maxlength="4000" placeholder="Ex.: 1d8 cortante · +1 em ataques · Recupera 2d4+2 PV"')+
    '<details class="forge-advanced" data-item-reading '+(readable(kind)?'open':'hidden')+'><summary>Conteúdo legível / Documento / Celular</summary><div class="forge-advanced-body">'+
     input('origin','Autor, remetente ou data (opcional)',e?.origin||'','text','maxlength="160"')+
     '<div data-phone-help '+(kind==='phone'?'':'hidden')+'><label>Fotos do celular<input type="file" multiple name="phoneFiles" accept="image/jpeg,image/png,image/webp"></label>'+(e?.photos||[]).map((p,i)=>'<label><input type="checkbox" data-remove-photo="'+i+'"> Remover '+esc(p.name)+'</label>').join('')+'<small>Até 6 fotos. Comece cada conversa pelo nome do contato, separe conversas por linha em branco e use &gt; para enviadas.</small></div>'+
     area('content','Texto que o portador pode ler',e?.content||'','rows="6" maxlength="24000"')+
    '</div></details>'+
    '<details class="forge-advanced"><summary>Vínculo com Diário e Segredos do Mestre</summary><div class="forge-advanced-body">'+
     select('journalId','Documento relacionado no diário',{'':'Sem vínculo',...Object.fromEntries((row.state.journal||[]).map(j=>[j.id,j.title]))},e?.journalId||'')+
     area('gmNotes','Segredos do mestre (privado)',e?.gmNotes||'','rows="3" maxlength="8000" placeholder="Maldições ocultas, valor real, gatilhos de cena..."')+
    '</div></details>'+
    (canQuickGrant?'<div class="forge-quick-grant">'+select('grantCharacterId','Entregar cópia imediatamente (opcional)',{'':'Apenas salvar no catálogo',...Object.fromEntries(characters.map(c=>[c.id,c.name+(c.hidden?' · oculta':'')]))},'')+'</div>':'')+
   '</div>'+
   previewPanel+
  '</div>'+
  '<div class="forge-footer"><p class="muted">'+(e?.id?'Alterar o modelo no catálogo não altera cópias já entregues.':'O item fica salvo no catálogo e pode ser entregue ou colocado na mesa.')+'</p>'+submit(e?.id?'Salvar alterações':'Forjar item')+'</div>';
}

export function itemGrantForm(e,row,ui){const {esc,input,select,submit}=ui;return hidden(e,esc)+'<p>Entregar uma cópia de <strong>'+esc(e.name)+'</strong>. O original permanece no catálogo.</p>'+select('characterId','Ficha destinatária',Object.fromEntries(row.state.characters.map(c=>[c.id,c.name+(c.hidden?' · oculta':'')])),'')+input('quantity','Quantidade',1,'number','min="1" max="999999" step="1" required')+submit('Entregar à ficha');}

export function itemDetails(e,row,ui){
 const {esc,button}=ui;
 const journal=row.state.journal?.find(j=>j.id===e.journalId);
 const sz=itemSize(e);
 return '<article class="item-details" style="'+itemTheme(e)+'">'+itemIdentity(e,ui)+usageBar(e,ui,Boolean(e.characterId)&&(row.master||row.characterId===e.characterId),true)+'<section class="item-description" aria-label="Descrição do item"><p class="journal-body">'+esc(e.description||'Sem descrição.')+'</p></section>'+readingCard(e,esc)+(e.properties?'<section class="item-properties"><h4>Propriedades e efeitos</h4><p class="journal-body">'+esc(e.properties)+'</p></section>':'')+'<dl class="item-facts"><div><dt>Peso por unidade</dt><dd>'+esc(e.weight)+' kg</dd></div><div><dt>Valor</dt><dd>'+esc(e.value||'—')+'</dd></div><div><dt>Espaço na mochila</dt><dd>'+sz.w+' × '+sz.h+'</dd></div>'+(e.characterId?'<div><dt>Quantidade</dt><dd>'+esc(e.quantity)+' unidades</dd></div><div><dt>Local</dt><dd>'+(e.equipped?'Equipado':'Na mochila')+'</dd></div>':'')+'</dl>'+(e.characterId&&e.notes?'<section class="item-properties"><h4>Suas anotações</h4><p class="journal-body">'+esc(e.notes)+'</p></section>':'')+(journal?'<aside class="panel"><h3>Diário · '+esc(journal.title)+'</h3><p class="journal-body">'+esc(journal.body)+'</p></aside>':'')+(row.master&&e.gmNotes?'<details class="journal-secret"><summary>Segredos do mestre</summary><p class="journal-body">'+esc(e.gmNotes)+'</p></details>':'')+'<div class="actions item-detail-actions">'+equipControl(e,row,ui)+(e.characterId?button('Quantidade e anotações','itemManage','primary','',e.id):'')+(!row.master&&e.characterId===row.characterId&&e.characterId?button('Compartilhar por tempo limitado','shareMaterial','small','','item/'+e.id)+(e.quantity>0?button('Entregar a um aliado','playerTransfer','small','',e.id):''):'')+(row.master?button('Editar na Forja','itemEdit','','',e.id)+(!e.characterId?button('Entregar','itemGrant','','',e.id)+button('Colocar na mesa','lootPlace','','',e.id)+button('Duplicar','itemDuplicate','ghost','',e.id):'')+button('Excluir de todos os inventários','itemDelete','danger','',e.id):row.characterId&&e.characterId===row.characterId?button('Descartar item','itemDelete','danger','',e.id):'')+'</div></article>';
}

export function itemManageForm(e,ui){const {esc,input,area,submit}=ui;return hidden(e,esc)+input('quantity','Quantidade (0 para esgotado)',e.quantity,'number','required min="0" max="999999" step="1"')+(canEquipKind(e.kind)?'<label class="check"><input type="checkbox" name="equipped" '+(e.equipped?'checked':'')+'>Equipado</label>':'')+area('notes','Anotações do portador',e.notes||'','maxlength="4000" rows="5"')+submit('Salvar inventário');}
