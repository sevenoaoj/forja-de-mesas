// Interactive Pointer Events controller for the spatial backpack grid.
import {defaultBagConfig,itemFootprint,canPlaceInGrid,resolveBagLayout,autoPackBag} from '../inventory-bag-model.mjs';

export function createInventoryBag({getState,onMove,onEquip,onOpen,onAutoPack,report,document:doc=globalThis.document}){
  let root=null,events=null,drag=null,ghost=null;

  function clearGhost(){
    ghost?.remove();ghost=null;
    root?.querySelectorAll('.bag-cell-ghost').forEach(el=>el.remove());
    root?.querySelectorAll('.is-bag-dragging,.is-drop-hover').forEach(el=>{
      el.classList.remove('is-bag-dragging','is-drop-hover');
    });
  }

  function buildOccupied(characterId,excludeId){
    const state=getState();
    const character=(state.characters||[]).find(c=>c.id===characterId);
    const config=defaultBagConfig(character,state);
    const stored=(state.inventory||[]).filter(e=>e.characterId===characterId&&!e.equipped&&e.id!==excludeId);
    const layout=resolveBagLayout(stored,config);
    const occupied=new Map();
    for(const p of layout.placed){
      for(let dy=0;dy<p.h;dy++)for(let dx=0;dx<p.w;dx++){
        occupied.set((p.x+dx)+','+(p.y+dy),p.item.id);
      }
    }
    return {occupied,config,displayRows:layout.rows};
  }

  function updateGhost(clientX,clientY){
    if(!drag)return;
    const grid=drag.grid,rect=grid.getBoundingClientRect();
    const cellW=rect.width/drag.cols,cellH=rect.height/drag.rows;
    const fp=itemFootprint(drag.item,drag.rotated);
    if(ghost){
      ghost.style.left=(clientX-cellW*fp.w/2)+'px';
      ghost.style.top=(clientY-cellH*fp.h/2)+'px';
      ghost.style.width=Math.max(44,cellW*fp.w-4)+'px';
      ghost.style.height=Math.max(44,cellH*fp.h-4)+'px';
    }
    const equipZone=root.querySelector('[data-bag-equip-zone]');
    const equipRect=equipZone?.getBoundingClientRect();
    const overEquip=Boolean(drag.canEquip&&equipRect&&clientX>=equipRect.left&&clientX<=equipRect.right&&clientY>=equipRect.top&&clientY<=equipRect.bottom);
    if(equipZone)equipZone.classList.toggle('is-drop-hover',overEquip);
    if(overEquip){
      drag.target={kind:'equip'};
      if(drag.indicator)drag.indicator.hidden=true;
      return;
    }

    const inside=clientX>=rect.left-12&&clientX<=rect.right+12&&clientY>=rect.top-12&&clientY<=rect.bottom+12;
    if(!inside){
      drag.target=null;
      if(drag.indicator)drag.indicator.hidden=true;
      return;
    }
    const relX=clientX-rect.left-(fp.w*cellW)/2;
    const relY=clientY-rect.top-(fp.h*cellH)/2;
    const gx=Math.max(0,Math.min(drag.cols-fp.w,Math.round(relX/cellW)));
    const maxY=drag.config.unlimited?drag.rows:Math.max(0,drag.rows-fp.h);
    const gy=Math.max(0,Math.min(maxY,Math.round(relY/cellH)));
    const valid=canPlaceInGrid(drag.occupied,drag.cols,drag.rows,gx,gy,fp.w,fp.h,drag.config.unlimited);
    drag.target={kind:'grid',x:gx,y:gy,w:fp.w,h:fp.h,rotated:drag.rotated,valid};
    if(!drag.indicator&&doc.createElement){
      drag.indicator=doc.createElement('div');
      drag.indicator.className='bag-cell-ghost';
      grid.appendChild(drag.indicator);
    }
    if(drag.indicator){
      drag.indicator.hidden=false;
      drag.indicator.style.gridColumn=(gx+1)+' / span '+fp.w;
      drag.indicator.style.gridRow=(gy+1)+' / span '+fp.h;
      drag.indicator.classList.toggle('is-valid',valid);
      drag.indicator.classList.toggle('is-invalid',!valid);
    }
  }

  function pointerDown(event){
    if(event.button!==0||drag)return;
    if(event.target.closest('button:not([data-bag-item])'))return;
    const card=event.target.closest('[data-bag-item]');
    if(!card)return;
    const shell=card.closest('[data-bag-shell]');
    const grid=shell?.querySelector('[data-bag-grid]');
    if(!shell||!grid)return;
    const characterId=shell.dataset.bagCharacter;
    const itemId=card.dataset.bagItem;
    const state=getState();
    const item=(state.inventory||[]).find(e=>e.id===itemId&&e.characterId===characterId);
    if(!item)return;
    const {occupied,config,displayRows}=buildOccupied(characterId,itemId);
    const cols=Number(grid.dataset.bagCols)||config.cols;
    const rows=Number(grid.dataset.bagRows)||displayRows;
    card.setPointerCapture?.(event.pointerId);
    drag={
      pointer:event.pointerId,
      card,
      grid,
      characterId,
      item,
      occupied,
      config,
      cols,
      rows,
      canEquip:card.dataset.bagEquipable==='true',
      rotated:Boolean(item.bagPos?.rotated),
      startX:event.clientX,
      startY:event.clientY,
      moved:false,
      target:null,
      indicator:null
    };
  }

  function pointerMove(event){
    if(!drag||drag.pointer!==event.pointerId)return;
    if(!drag.moved){
      if(Math.hypot(event.clientX-drag.startX,event.clientY-drag.startY)<6)return;
      drag.moved=true;
      drag.card.classList.add('is-bag-dragging');
      if(doc.createElement&&doc.body?.appendChild){
        ghost=doc.createElement('div');
        ghost.className='bag-drag-ghost';
        ghost.style.setProperty('--item-accent',drag.item.accent||'#dfbb73');
        ghost.innerHTML='<strong>'+drag.item.name.replace(/[<>&]/g,'')+'</strong><small>Tecla R gira</small>';
        doc.body.appendChild(ghost);
      }
    }
    event.preventDefault();
    drag.lastX=event.clientX;drag.lastY=event.clientY;
    updateGhost(event.clientX,event.clientY);
  }

  async function pointerUp(event){
    if(!drag||drag.pointer!==event.pointerId)return;
    const current=drag;
    drag=null;
    clearGhost();
    if(!current.moved){
      onOpen?.(current.item.id);
      return;
    }
    if(!current.target)return;
    if(current.target.kind==='equip'){
      await onEquip?.(current.item,true);
      return;
    }
    if(current.target.kind==='grid'&&current.target.valid){
      const {x,y,rotated}=current.target;
      if(current.item.equipped){
        await onEquip?.(current.item,false);
      }
      await onMove?.(current.characterId,[{id:current.item.id,x,y,rotated}]);
    }else if(current.target.kind==='grid'&&!current.target.valid){
      report?.('Espaço ocupado na mochila. Pressione R para girar ou libere espaço.');
    }
  }

  function cancel(){
    drag=null;
    clearGhost();
  }

  function keyDown(event){
    if(!drag)return;
    if(event.key==='Escape'){event.preventDefault();cancel();return;}
    if((event.key==='r'||event.key==='R')&&drag.moved){
      event.preventDefault();
      drag.rotated=!drag.rotated;
      updateGhost(drag.lastX??drag.startX,drag.lastY??drag.startY);
    }
  }

  async function onClick(event){
    const rotateBtn=event.target.closest('[data-bag-rotate]');
    if(rotateBtn){
      event.stopPropagation();
      const shell=rotateBtn.closest('[data-bag-shell]');
      const characterId=shell?.dataset.bagCharacter;
      const itemId=rotateBtn.dataset.bagRotate;
      const state=getState();
      const item=(state.inventory||[]).find(e=>e.id===itemId&&e.characterId===characterId);
      if(!item)return;
      const {occupied,config,displayRows}=buildOccupied(characterId,itemId);
      const nextRotated=!item.bagPos?.rotated;
      const fp=itemFootprint(item,nextRotated);
      const x=item.bagPos?.x??0,y=item.bagPos?.y??0;
      if(canPlaceInGrid(occupied,config.cols,displayRows,x,y,fp.w,fp.h,config.unlimited)){
        await onMove?.(characterId,[{id:itemId,x,y,rotated:nextRotated}]);
      }else{
        report?.('Não há espaço para girar este item aqui. Arraste-o para uma área livre.');
      }
      return;
    }
    const autoBtn=event.target.closest('[data-bag-autopack]');
    if(autoBtn){
      const characterId=autoBtn.dataset.bagAutopack;
      const state=getState();
      const character=(state.characters||[]).find(c=>c.id===characterId);
      const config=defaultBagConfig(character,state);
      const stored=(state.inventory||[]).filter(e=>e.characterId===characterId&&!e.equipped);
      if(!stored.length)return;
      const packed=autoPackBag(stored,config);
      const positions=[
        ...packed.positions,
        ...packed.overflow.map(id=>({id,clear:true}))
      ];
      if(positions.length)await onAutoPack?.(characterId,positions);
    }
  }

  function mount(nextRoot){
    events?.abort();cancel();root=nextRoot;
    if(!root)return;
    events=new AbortController();
    const opts={signal:events.signal};
    root.addEventListener('pointerdown',pointerDown,opts);
    root.addEventListener('pointermove',pointerMove,opts);
    root.addEventListener('pointerup',pointerUp,opts);
    root.addEventListener('pointercancel',cancel,opts);
    root.addEventListener('click',onClick,opts);
    doc.addEventListener?.('keydown',keyDown,opts);
  }

  return {mount,dispose(){events?.abort();cancel();root=null;}};
}
