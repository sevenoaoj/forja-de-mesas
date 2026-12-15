const photoSource=value=>typeof value==='string'&&/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(value);

export function parseLegacyPhoneThreads(content='') {
  const chats=new Map();
  for (const block of String(content||'').split(/\r?\n\s*\r?\n/).filter(Boolean)) {
    const [first,...lines]=block.split(/\r?\n/);
    const contact=lines.length?first.trim():'Mensagens';
    if (!chats.has(contact)) chats.set(contact,{id:'legacy-'+chats.size,contact,subtitle:'',unread:0,messages:[]});
    const thread=chats.get(contact);
    for (const line of lines.length?lines:[first]) {
      const outgoing=line.startsWith('>');
      const raw=outgoing?line.slice(1).trim():line.trim();
      const photoMatch=/^\[foto:(.+)\]$/.exec(raw);
      const deleted=raw==='[apagada]';
      thread.messages.push({
        from:outgoing?'me':'them',
        text:deleted||photoMatch?'':raw,
        time:'',
        ...(deleted?{deleted:true}:{}),
        ...(photoMatch?{photo:photoMatch[1]}:{})
      });
    }
  }
  return [...chats.values()];
}

function effectiveThreads(item) {
  const structured=Array.isArray(item.phone?.threads)&&item.phone.threads.length?item.phone.threads:null;
  if (structured) return structured;
  return parseLegacyPhoneThreads(item.content||'');
}

function crackedOverlay() {
  return '<svg class="phone-cracks" viewBox="0 0 320 620" preserveAspectRatio="none" aria-hidden="true">'+
    '<g stroke="rgba(255,255,255,0.28)" stroke-width="1.2" fill="none">'+
    '<path d="M265 0 L228 74 L252 132 L198 184 L216 250 M228 74 L164 102 L120 90 M228 74 L320 96 M198 184 L132 220 L86 212 M252 132 L308 175"/>'+
    '<path d="M20 620 L62 558 L45 496 M62 558 L118 530" stroke-opacity="0.6"/>'+
    '</g></svg>';
}

export function renderImmersivePhone(item,{esc,worldClock=null,master=false,canInteract=false,activeCall=null}={}) {
  const photos=(item.photos||[]).filter(p=>photoSource(p?.src));
  const cfg=item.phone||{};
  const theme=['dark','light','cracked','retro'].includes(cfg.theme)?cfg.theme:'dark';
  const useWorld=cfg.useWorldClock!==false&&Boolean(worldClock?.time);
  const displayTime=(useWorld?worldClock.time:cfg.time)||worldClock?.time||'09:00';
  const displayDay=(useWorld?worldClock?.day:'')||item.origin||item.name||'Celular';
  const carrier=cfg.carrier||'4G';
  const battery=Number.isFinite(Number(cfg.battery))?Math.max(0,Math.min(100,Math.round(Number(cfg.battery)))):84;
  const wallpaper=cfg.wallpaper||'#1e293b';
  const locked=cfg.locked===true;
  const notifications=Array.isArray(cfg.notifications)?cfg.notifications:[];
  const threads=effectiveThreads(item);
  const calls=Array.isArray(cfg.calls)?cfg.calls:[];
  const notes=Array.isArray(cfg.notes)?cfg.notes:[];
  const unreadTotal=threads.reduce((sum,t)=>sum+(Number(t.unread)||0),0);
  const missedTotal=calls.filter(c=>c.type==='missed').length;

  const thumb=(photo,i)=>'<button type="button" class="phone-thumb" data-phone-photo="'+i+'" aria-label="Ampliar '+esc(photo.name)+'"><img loading="lazy" alt="'+esc(photo.name)+'" src="'+photo.src+'">'+(photo.caption?'<span>'+esc(photo.caption)+'</span>':'')+'</button>';

  const renderMessage=msg=>{
    if (msg.deleted) {
      return '<div class="phone-bubble '+(msg.from==='me'?'sent':'')+' is-deleted"><span>🚫 Mensagem apagada</span>'+(msg.time?'<time>'+esc(msg.time)+'</time>':'')+'</div>';
    }
    if (msg.from==='system') {
      return '<div class="phone-system-msg">'+esc(msg.text)+(msg.time?' · '+esc(msg.time):'')+'</div>';
    }
    const photoIdx=msg.photo?photos.findIndex(p=>p.name===msg.photo):-1;
    const inlinePhoto=photoIdx>=0?thumb(photos[photoIdx],photoIdx):'';
    return '<div class="phone-bubble '+(msg.from==='me'?'sent':'')+'">'+inlinePhoto+(msg.text?'<p>'+esc(msg.text)+'</p>':'')+(msg.time?'<time>'+esc(msg.time)+'</time>':'')+'</div>';
  };

  const newThreadBar=canInteract
    ? '<div class="phone-action-bar"><button type="button" class="btn small primary" data-phone-new-msg data-id="'+esc(item.id)+'" data-version="'+esc(item.version||0)+'">+ Nova mensagem</button></div>'
    : '';

  const threadListHtml=newThreadBar+(threads.length
    ? '<div class="phone-thread-list" data-phone-thread-list>'+threads.map((t,idx)=>{
        const last=t.messages?.at(-1);
        const preview=last?(last.deleted?'🚫 Mensagem apagada':last.photo?'📷 Foto':last.text):'Sem mensagens';
        return '<button type="button" class="phone-thread-row" data-phone-open-thread="'+idx+'">'+
          '<span class="phone-contact-avatar" aria-hidden="true">'+esc((t.contact||'?')[0].toUpperCase())+'</span>'+
          '<span class="phone-thread-copy"><strong>'+esc(t.contact)+'</strong><small>'+esc(preview.slice(0,52))+'</small></span>'+
          '<span class="phone-thread-meta">'+(last?.time?'<time>'+esc(last.time)+'</time>':'')+(t.unread>0?'<em class="phone-unread">'+t.unread+'</em>':'')+'</span>'+
        '</button>';
      }).join('')+'</div>'+
      threads.map((t,idx)=>
        '<div class="phone-thread-view" data-phone-thread-view="'+idx+'" hidden>'+
          '<header class="phone-chat-head"><button type="button" class="phone-back-btn" data-phone-thread-back>‹</button><div><strong>'+esc(t.contact)+'</strong>'+(t.subtitle?'<small>'+esc(t.subtitle)+'</small>':'')+'</div>'+
          (canInteract?'<button type="button" class="phone-mini-call" data-phone-quick-call="'+esc(t.contact)+'" data-id="'+esc(item.id)+'" title="Ligar para '+esc(t.contact)+'">📞</button>':'')+'</header>'+
          '<div class="phone-chat-scroll">'+(t.messages?.length?t.messages.map(renderMessage).join(''):'<p class="phone-empty">Sem mensagens.</p>')+'</div>'+
          (canInteract?'<div class="phone-chat-composer"><input type="text" data-phone-reply-input placeholder="Escrever mensagem..." maxlength="1000" autocomplete="off"><button type="button" class="phone-send-btn" data-phone-reply-send data-id="'+esc(item.id)+'" data-version="'+esc(item.version||0)+'" data-contact="'+esc(t.contact)+'" aria-label="Enviar">➤</button></div>':'')+
        '</div>'
      ).join('')
    : '<p class="phone-empty">Nenhuma conversa salva.</p>');

  const dialerBar=canInteract
    ? '<div class="phone-dialer-bar"><input type="text" data-phone-dial-input placeholder="Ligar para (nome ou número)..." maxlength="60" autocomplete="off"><button type="button" class="phone-call-go" data-phone-dial-btn data-id="'+esc(item.id)+'">📞 Ligar</button></div>'
    : '';

  const callsHtml=dialerBar+(calls.length
    ? '<ul class="phone-call-list">'+calls.map((c)=>{
        const icon=c.type==='missed'?'↙':c.type==='incoming'?'↙':'↗';
        const label=c.type==='missed'?'Perdida':c.type==='incoming'?'Recebida':'Efetuada';
        return '<li class="phone-call-item is-'+esc(c.type)+'">'+
          '<div class="phone-call-main"><span class="phone-call-icon" aria-hidden="true">'+icon+'</span><div><strong>'+esc(c.contact)+'</strong><small>'+label+(c.duration?' · '+esc(c.duration):'')+'</small></div><time>'+esc(c.time||'')+'</time>'+
          (canInteract?'<button type="button" class="phone-mini-call" data-phone-quick-call="'+esc(c.contact)+'" data-id="'+esc(item.id)+'" title="Ligar de volta">📞</button>':'')+'</div>'+
          (c.voicemail?'<details class="phone-voicemail"><summary>🎙 Ouvir correio de voz</summary><p>'+esc(c.voicemail)+'</p></details>':'')+
        '</li>';
      }).join('')+'</ul>'
    : '<p class="phone-empty">Nenhum registro de ligação.</p>');

  const notesHtml=(canInteract?'<div class="phone-action-bar"><button type="button" class="btn small primary" data-phone-note-new data-id="'+esc(item.id)+'" data-version="'+esc(item.version||0)+'">+ Nova nota</button></div>':'')+
    (notes.length
      ? '<div class="phone-notes-list">'+notes.map((n,idx)=>
          '<article class="phone-note-card"><header><strong>'+esc(n.title||'Nota')+'</strong>'+(n.date?'<time>'+esc(n.date)+'</time>':'')+'</header><p>'+esc(n.body||'')+'</p>'+
          (canInteract?'<div class="phone-note-actions"><button type="button" class="btn small ghost" data-phone-note-edit="'+idx+'" data-id="'+esc(item.id)+'" data-version="'+esc(item.version||0)+'">Editar</button><button type="button" class="btn small ghost danger" data-phone-note-del="'+idx+'" data-id="'+esc(item.id)+'" data-version="'+esc(item.version||0)+'">Excluir</button></div>':'')+'</article>'
        ).join('')+'</div>'
      : '<p class="phone-empty">Nenhuma anotação no aparelho.</p>');

  const galleryHtml=(canInteract&&photos.length<8?'<div class="phone-action-bar"><button type="button" class="btn small primary" data-phone-photo-add data-id="'+esc(item.id)+'" data-version="'+esc(item.version||0)+'">+ Adicionar foto ('+photos.length+'/8)</button></div>':'')+
    '<div class="phone-gallery">'+(photos.length?photos.map(thumb).join(''):'<p class="phone-empty">Nenhuma foto na galeria.</p>')+'</div>';

  const showCallOverlay=activeCall&&!locked&&(activeCall.status==='ringing'||activeCall.status==='connected'||Date.now()-(activeCall.endedAt||activeCall.startedAt||0)<15000);
  const activeCallOverlay=showCallOverlay
    ? '<div class="phone-call-overlay is-'+esc(activeCall.status)+'" data-phone-call-overlay="'+esc(activeCall.id)+'">'+
        '<div class="phone-call-avatar" aria-hidden="true">'+esc((activeCall.contact||'?')[0].toUpperCase())+'</div>'+
        '<strong>'+esc(activeCall.contact)+'</strong>'+
        '<p class="phone-call-status">'+(activeCall.status==='ringing'?'Chamando…':activeCall.status==='connected'?'🟢 Em ligação ao vivo':activeCall.status==='declined'?'Chamada recusada / Caixa postal':'Chamada encerrada')+'</p>'+
        (activeCall.voicemail?'<blockquote class="phone-call-vm">“'+esc(activeCall.voicemail)+'”</blockquote>':'')+
        (activeCall.status==='ringing'||activeCall.status==='connected'
          ? '<button type="button" class="phone-hangup-btn" data-phone-call-end data-call-id="'+esc(activeCall.id)+'" data-id="'+esc(item.id)+'">Desligar</button>'
          : '<button type="button" class="btn small" data-phone-call-dismiss="'+esc(activeCall.id)+'">Fechar</button>')+
      '</div>'
    : '';

  const lockNotifs=notifications.length
    ? '<div class="phone-lock-notifs">'+notifications.map(n=>
        '<div class="phone-lock-notif"><header><span>'+esc(n.app||'Mensagens')+'</span><time>'+esc(n.time||'')+'</time></header><strong>'+esc(n.title||'')+'</strong><p>'+esc(n.text||'')+'</p></div>'
      ).join('')+'</div>'
    : '';

  const keypad='<div class="phone-keypad" role="group" aria-label="Teclado numérico">'+
    ['1','2','3','4','5','6','7','8','9','⌫','0','✓'].map(k=>
      '<button type="button" class="phone-key" data-phone-key="'+k+'">'+k+'</button>'
    ).join('')+'</div>';

  const lockScreen='<div class="phone-lock-screen" data-phone-lock-screen style="--phone-wall:'+esc(wallpaper)+'" '+(locked?'':'hidden')+'>'+
    '<div class="phone-lock-top"><span class="phone-lock-icon" aria-hidden="true">🔒</span><strong class="phone-lock-clock">'+esc(displayTime)+'</strong><small>'+esc(displayDay)+'</small></div>'+
    lockNotifs+
    '<div class="phone-unlock-box">'+
      (cfg.passcodeHint?'<p class="phone-hint">Dica: '+esc(cfg.passcodeHint)+'</p>':'')+
      '<div class="phone-pin-row"><input type="password" class="phone-pin-input" data-phone-pin-input placeholder="Digite a senha / PIN" maxlength="16" autocomplete="off"><button type="button" class="btn small primary" data-phone-unlock-submit data-id="'+esc(item.id)+'" data-version="'+esc(item.version||0)+'">Desbloquear</button></div>'+
      keypad+
      '<p class="phone-pin-error" data-phone-pin-error hidden></p>'+
    '</div>'+
  '</div>';

  const gmBanner=master&&locked
    ? '<div class="phone-gm-bar"><small>🔒 Bloqueado para o jogador (PIN: <strong>'+esc(cfg.passcode||'')+'</strong>)</small><button type="button" class="btn small ghost" data-phone-gm-peek>Ver desbloqueado</button></div>'
    : '';

  const liveMsgBtn=master&&item.characterId
    ? '<div class="phone-gm-bar"><small>Aparelho ativo na mochila do jogador</small><button type="button" class="btn small primary" data-act="phoneLiveMessage" data-id="'+esc(item.id)+'">✉ Enviar mensagem ao vivo</button></div>'
    : '';

  const dock='<nav class="phone-dock" aria-label="Aplicativos">'+
    '<button type="button" data-phone-app="messages" aria-pressed="true"><span>💬</span><small>Mensagens</small>'+(unreadTotal?'<em class="phone-badge">'+unreadTotal+'</em>':'')+'</button>'+
    '<button type="button" data-phone-app="calls" aria-pressed="false"><span>📞</span><small>Ligações</small>'+(missedTotal?'<em class="phone-badge is-danger">'+missedTotal+'</em>':'')+'</button>'+
    '<button type="button" data-phone-app="photos" aria-pressed="false"><span>🖼</span><small>Fotos</small>'+(photos.length?'<em class="phone-badge is-muted">'+photos.length+'</em>':'')+'</button>'+
    '<button type="button" data-phone-app="notes" aria-pressed="false"><span>📝</span><small>Notas</small>'+(notes.length?'<em class="phone-badge is-muted">'+notes.length+'</em>':'')+'</button>'+
  '</nav>';

  return '<section data-document="phone" class="item-reading reading-phone phone-immersive-wrap">'+
    gmBanner+liveMsgBtn+
    '<div class="phone-chassis phone-theme-'+esc(theme)+'" data-phone-chassis>'+
      (theme==='cracked'?crackedOverlay():'')+
      '<div class="phone-statusbar"><span>'+esc(displayTime)+'</span><span class="phone-notch" aria-hidden="true"></span><span class="phone-status-right"><span>'+esc(carrier)+'</span><span class="phone-battery'+(battery<=20?' is-low':'')+'">'+battery+'%</span></span></div>'+
      lockScreen+
      activeCallOverlay+
      '<div class="phone-os" data-phone-os '+(locked?'hidden':'')+'>'+
        '<div class="phone-screen-body">'+
          '<div data-phone-screen="messages">'+threadListHtml+'</div>'+
          '<div data-phone-screen="calls" hidden>'+callsHtml+'</div>'+
          '<div data-phone-screen="photos" hidden>'+galleryHtml+'</div>'+
          '<div data-phone-screen="notes" hidden>'+notesHtml+'</div>'+
          '<div class="phone-viewer" data-phone-viewer hidden><div class="phone-viewer-head"><button type="button" class="phone-back-btn" data-phone-back>‹ Voltar</button>'+(canInteract?'<button type="button" class="btn small ghost danger" data-phone-photo-del data-id="'+esc(item.id)+'" data-version="'+esc(item.version||0)+'">Remover</button>':'')+'</div><img alt=""><p></p></div>'+
        '</div>'+
        dock+
      '</div>'+
      '<div class="phone-home-bar" aria-hidden="true"></div>'+
    '</div>'+
  '</section>';
}

export function handlePhoneClick(target,callbacks={}) {
  const {onUnlock,onReply,onNewMessage,onPhotoAdd,onPhotoDelete,onNoteEdit,onNoteDelete,onCallStart,onCallEnd}=callbacks;
  const phone=target.closest('.reading-phone');
  if (!phone) return;
  const button=target.closest('button');
  if (!button) return;

  if (button.hasAttribute('data-phone-call-dismiss')) {
    const callId=button.dataset.phoneCallDismiss;
    phone.querySelector('[data-phone-call-overlay]')?.remove();
    callbacks.onCallDismiss?.(callId);
    return;
  }
  if (button.hasAttribute('data-phone-call-end')) {
    onCallEnd?.({id:button.dataset.id,callId:button.dataset.callId});
    return;
  }
  if (button.hasAttribute('data-phone-dial-btn')) {
    const input=phone.querySelector('[data-phone-dial-input]');
    const contact=(input?.value||'').trim();
    if (contact) onCallStart?.({id:button.dataset.id,contact});
    else input?.focus();
    return;
  }
  if (button.hasAttribute('data-phone-quick-call')) {
    onCallStart?.({id:button.dataset.id,contact:button.dataset.phoneQuickCall});
    return;
  }
  if (button.hasAttribute('data-phone-new-msg')) {
    onNewMessage?.({id:button.dataset.id,version:Number(button.dataset.version)});
    return;
  }
  if (button.hasAttribute('data-phone-reply-send')) {
    const view=button.closest('[data-phone-thread-view]');
    const input=view?.querySelector('[data-phone-reply-input]');
    const text=(input?.value||'').trim();
    if (text) onReply?.({id:button.dataset.id,version:Number(button.dataset.version),contact:button.dataset.contact,text});
    else input?.focus();
    return;
  }
  if (button.hasAttribute('data-phone-photo-add')) {
    onPhotoAdd?.({id:button.dataset.id,version:Number(button.dataset.version)});
    return;
  }
  if (button.hasAttribute('data-phone-photo-del')) {
    const name=phone.querySelector('[data-phone-viewer] img')?.alt;
    if (name) onPhotoDelete?.({id:button.dataset.id,version:Number(button.dataset.version),name});
    return;
  }
  if (button.hasAttribute('data-phone-note-new')) {
    onNoteEdit?.({id:button.dataset.id,version:Number(button.dataset.version),index:-1});
    return;
  }
  if (button.hasAttribute('data-phone-note-edit')) {
    onNoteEdit?.({id:button.dataset.id,version:Number(button.dataset.version),index:Number(button.dataset.phoneNoteEdit)});
    return;
  }
  if (button.hasAttribute('data-phone-note-del')) {
    onNoteDelete?.({id:button.dataset.id,version:Number(button.dataset.version),index:Number(button.dataset.phoneNoteDel)});
    return;
  }

  if (button.hasAttribute('data-phone-gm-peek')) {
    const lock=phone.querySelector('[data-phone-lock-screen]');
    const os=phone.querySelector('[data-phone-os]');
    if (lock&&os) {
      const peeking=lock.hidden;
      lock.hidden=!peeking;
      os.hidden=peeking;
      button.textContent=peeking?'Ver desbloqueado':'Ver bloqueado';
    }
    return;
  }

  if (button.hasAttribute('data-phone-key')) {
    const key=button.dataset.phoneKey;
    const input=phone.querySelector('[data-phone-pin-input]');
    if (!input) return;
    if (key==='⌫') input.value=input.value.slice(0,-1);
    else if (key==='✓') phone.querySelector('[data-phone-unlock-submit]')?.click();
    else if (input.value.length<16) input.value+=key;
    return;
  }

  if (button.hasAttribute('data-phone-unlock-submit')) {
    const input=phone.querySelector('[data-phone-pin-input]');
    const errEl=phone.querySelector('[data-phone-pin-error]');
    const code=(input?.value||'').trim();
    if (!code) {if(errEl){errEl.textContent='Digite a senha para desbloquear.';errEl.hidden=false;}return;}
    onUnlock?.({id:button.dataset.id,version:Number(button.dataset.version),code,errEl,input,chassis:phone.querySelector('[data-phone-chassis]')});
    return;
  }

  const viewer=phone.querySelector('[data-phone-viewer]');
  const nav=phone.querySelector('.phone-dock');

  if (button.hasAttribute('data-phone-photo')) {
    const image=button.querySelector('img');
    if (viewer&&image) {
      viewer.querySelector('img').src=image.src;
      viewer.querySelector('img').alt=image.alt;
      viewer.querySelector('p').textContent=button.querySelector('span')?.textContent||image.alt;
      const openScreen=phone.querySelector('[data-phone-screen]:not([hidden])');
      if (openScreen) openScreen.hidden=true;
      if (nav) nav.hidden=true;
      viewer.hidden=false;
      viewer.querySelector('button')?.focus();
    }
    return;
  }

  if (button.hasAttribute('data-phone-open-thread')) {
    const idx=button.dataset.phoneOpenThread;
    const list=phone.querySelector('[data-phone-thread-list]');
    if (list) list.hidden=true;
    for (const view of phone.querySelectorAll('[data-phone-thread-view]')) {
      const open=view.dataset.phoneThreadView===idx;
      view.hidden=!open;
      if (open) {
        const scroller=view.querySelector('.phone-chat-scroll');
        if (scroller) scroller.scrollTop=scroller.scrollHeight;
      }
    }
    return;
  }

  if (button.hasAttribute('data-phone-thread-back')) {
    for (const view of phone.querySelectorAll('[data-phone-thread-view]')) view.hidden=true;
    const list=phone.querySelector('[data-phone-thread-list]');
    if (list) list.hidden=false;
    return;
  }

  if (button.hasAttribute('data-phone-back')||button.hasAttribute('data-phone-app')) {
    const app=button.dataset.phoneApp||nav?.querySelector('[aria-pressed=true]')?.dataset.phoneApp||'messages';
    if (viewer) viewer.hidden=true;
    if (nav) nav.hidden=false;
    for (const tab of nav?.querySelectorAll('button')||[]) tab.setAttribute('aria-pressed',String(tab.dataset.phoneApp===app));
    for (const screen of phone.querySelectorAll('[data-phone-screen]')) screen.hidden=screen.dataset.phoneScreen!==app;
    if (app==='messages') {
      const list=phone.querySelector('[data-phone-thread-list]');
      if (list) list.hidden=false;
      for (const view of phone.querySelectorAll('[data-phone-thread-view]')) view.hidden=true;
    }
  }
}

export function renderPhoneForgeFields(item,{esc,input,select,area,worldClock=null}) {
  const cfg=item?.phone||{};
  const threads=effectiveThreads(item||{});
  const calls=Array.isArray(cfg.calls)?cfg.calls:[];
  const notes=Array.isArray(cfg.notes)?cfg.notes:[];
  const notifs=Array.isArray(cfg.notifications)?cfg.notifications:[];

  const threadsText=threads.map(t=>
    t.contact+(t.subtitle?' | '+t.subtitle:'')+'\n'+
    (t.messages||[]).map(m=>{
      const prefix=m.from==='me'?'> ':m.from==='system'?'! ':'';
      const timeTag=m.time?'['+m.time+'] ':'';
      const body=m.deleted?'[apagada]':m.photo?'[foto:'+m.photo+']':m.text;
      return prefix+timeTag+body;
    }).join('\n')
  ).join('\n\n');

  const callsText=calls.map(c=>[c.type,c.contact,c.time,c.duration,c.voicemail].filter(Boolean).join(' | ')).join('\n');
  const notesText=notes.map(n=>n.title+(n.date?' | '+n.date:'')+'\n'+n.body).join('\n\n');
  const notifsText=notifs.map(n=>[n.app,n.title,n.text,n.time].join(' | ')).join('\n');

  return '<div class="phone-forge-box" data-phone-help '+(item?.kind==='phone'?'':'hidden')+'>'+
    '<div class="form-grid">'+
      select('phoneTheme','Visual do aparelho',{dark:'Moderno escuro',light:'Moderno claro',cracked:'Tela trincada (investigação)',retro:'Retrô / Antigo'},cfg.theme||'dark')+
      input('phoneCarrier','Sinal / Operadora',cfg.carrier||'4G','text','maxlength="24" placeholder="4G, 5G, Sem serviço, SOS"')+
      input('phoneBattery','Bateria (%)',cfg.battery??84,'number','min="0" max="100" step="1"')+
      input('phoneTime','Horário fixo (deixe vazio p/ horário global)',cfg.useWorldClock===false?(cfg.time||''):'','text','maxlength="16" placeholder="'+(worldClock?.time||'Ex.: 03:14')+'"')+
    '</div>'+
    '<label class="check"><input type="checkbox" name="phoneLocked" '+(cfg.locked?'checked':'')+'> Exigir senha / PIN na tela de bloqueio (opcional)</label>'+
    '<div class="form-grid">'+
      input('phonePasscode','Senha / PIN (só o mestre vê)',cfg.passcode||'','text','maxlength="16" placeholder="Ex.: 0419 ou palavra"')+
      input('phonePasscodeHint','Dica da senha (opcional)',cfg.passcodeHint||'','text','maxlength="100" placeholder="Ex.: Aniversário da irmã"')+
    '</div>'+
    area('phoneNotifications','Notificações na tela de bloqueio (1 por linha: App | Remetente | Texto | Hora)',notifsText,'rows="2" placeholder="Mensagens | Mãe | Me liga quando puder | 14:15"')+
    area('phoneThreads','Conversas (separe por linha em branco; > para enviadas; [HH:MM] opcional; [apagada]; [foto:arquivo.jpg])',threadsText,'rows="5" placeholder="Chefe | Visto às 14:10\n[14:02] Preciso do relatório hoje.\n> [14:05] Já estou saindo!"')+
    area('phoneCalls','Ligações (1 por linha: missed/incoming/outgoing | Contato | Hora | Duração | Correio de voz)',callsText,'rows="2" placeholder="missed | Desconhecido | 02:58 | | Deixei a chave debaixo do tapete..."')+
    area('phoneNotes','App Notas (separe notas por linha em branco; 1ª linha = Título | Data)',notesText,'rows="3" placeholder="Lembretes | Dia 1\nNão esquecer da reunião às 20h."')+
    '<label>Fotos na Galeria (até 8)<input type="file" multiple name="phoneFiles" accept="image/jpeg,image/png,image/webp"></label>'+
    (item?.photos||[]).map((p,i)=>'<label class="check"><input type="checkbox" data-remove-photo="'+i+'"> Remover '+esc(p.name)+'</label>').join('')+
  '</div>';
}

export function parsePhoneForgeData(data) {
  const locked=data.phoneLocked==='on';
  const time=(data.phoneTime||'').trim();
  const threads=[];
  for (const block of String(data.phoneThreads||'').split(/\r?\n\s*\r?\n/).filter(Boolean)) {
    const [head,...lines]=block.split(/\r?\n/);
    const [contactRaw,subtitleRaw='']=head.split('|');
    const contact=contactRaw.trim();
    if (!contact) continue;
    const messages=[];
    for (const line of lines) {
      let raw=line.trim();
      if (!raw) continue;
      let from='them';
      if (raw.startsWith('>')) {from='me';raw=raw.slice(1).trim();}
      else if (raw.startsWith('!')) {from='system';raw=raw.slice(1).trim();}
      let msgTime='';
      const tm=/^\[([^\]]{1,16})\]\s*(.*)$/.exec(raw);
      if (tm) {msgTime=tm[1].trim();raw=tm[2].trim();}
      const deleted=raw==='[apagada]';
      const photoMatch=/^\[foto:(.+)\]$/.exec(raw);
      messages.push({from,text:deleted||photoMatch?'':raw,time:msgTime,...(deleted?{deleted:true}:{}),...(photoMatch?{photo:photoMatch[1].trim()}:{})});
    }
    threads.push({contact,subtitle:subtitleRaw.trim(),unread:0,messages});
  }
  const calls=String(data.phoneCalls||'').split(/\r?\n/).map(line=>{
    const parts=line.split('|').map(s=>s.trim());
    if (parts.length<2||!parts[1]) return null;
    const type=['missed','incoming','outgoing'].includes(parts[0])?parts[0]:'missed';
    return {type,contact:parts[1],time:parts[2]||'',duration:parts[3]||'',voicemail:parts[4]||''};
  }).filter(Boolean);
  const notes=String(data.phoneNotes||'').split(/\r?\n\s*\r?\n/).filter(Boolean).map(block=>{
    const [head,...rest]=block.split(/\r?\n/);
    const [title,date='']=head.split('|').map(s=>s.trim());
    return {title:title||'Nota',date,body:rest.join('\n').trim()};
  });
  const notifications=String(data.phoneNotifications||'').split(/\r?\n/).map(line=>{
    const parts=line.split('|').map(s=>s.trim());
    if (!parts[0]&&!parts[1]) return null;
    return {app:parts[0]||'Mensagens',title:parts[1]||'',text:parts[2]||'',time:parts[3]||''};
  }).filter(Boolean);
  return {
    theme:data.phoneTheme||'dark',
    useWorldClock:!time,
    time,
    carrier:(data.phoneCarrier||'4G').trim(),
    battery:Math.max(0,Math.min(100,Math.round(Number(data.phoneBattery??84)))),
    locked,
    passcode:(data.phonePasscode||'').trim(),
    passcodeHint:(data.phonePasscodeHint||'').trim(),
    notifications,threads,calls,notes
  };
}
