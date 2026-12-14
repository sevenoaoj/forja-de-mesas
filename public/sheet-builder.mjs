import {displaySheetFormula,minimalStarterFields,narrativeStarterFields,trackStyles,normalizeIdentityConfig,normalizeModuleConfig,parseTrackValue} from '../model.mjs';
import {bentoPresets} from '../sheet-layout.mjs';
import {downloadSheetTemplate} from './sheet-templates.mjs';

const fieldTypeLabels={number:'Atributo numérico',counter:'Barra de recurso',track:'Trilha de caixas',select:'Lista de opções',check:'Caixa de marcação',text:'Texto curto',long:'Texto longo'};
const fieldTypeIcons={number:'#',counter:'▰',track:'●○',select:'▾',check:'☑',text:'T',long:'¶'};
const defaultResourceColor='#34d399';
const testBasePresets=['1d20','2d6','3d6','1d100','1d12','1d10','1d6'];

const uid=prefix=>prefix+'-'+(globalThis.crypto?.randomUUID?.().slice(0,12)||Math.random().toString(36).slice(2,10));

export function draftFromCampaign(state){
  const starter=state.sheetStarter||{};
  const fields=structuredClone(Array.isArray(state.fields)?state.fields:minimalStarterFields);
  return {
    name:'Padrão da campanha',
    description:'Modelo aplicado automaticamente às fichas desta campanha.',
    testBase:starter.testBase||'1d20',
    mosaicPreset:starter.mosaicPreset||'tactical',
    bodyStressEnabled:Boolean(starter.bodyStressEnabled),
    identity:normalizeIdentityConfig(starter.identity),
    modules:normalizeModuleConfig(starter.modules),
    shared:true,
    fields,
    skills:structuredClone(starter.skills||[]),
    rollButtons:structuredClone(starter.rollButtons||[]),
    abilities:structuredClone(starter.abilities||[]),
    masteries:structuredClone(starter.masteries||[]),
    resourceColors:{...(starter.resourceColors||{})}
  };
}

export function draftFromTemplate(item){
  return {
    name:item.name||'Novo modelo',
    description:item.description||'',
    testBase:item.testBase||'1d20',
    mosaicPreset:item.mosaicPreset||'tactical',
    bodyStressEnabled:Boolean(item.bodyStressEnabled),
    identity:normalizeIdentityConfig(item.identity),
    modules:normalizeModuleConfig(item.modules),
    shared:Boolean(item.shared),
    fields:structuredClone(item.fields||narrativeStarterFields),
    skills:structuredClone(item.skills||[]),
    rollButtons:structuredClone(item.rollButtons||[]),
    abilities:structuredClone(item.abilities||[]),
    masteries:structuredClone(item.masteries||[]),
    resourceColors:{...(item.resourceColors||{})}
  };
}

export function blankTemplateDraft(){
  return {
    name:'Novo modelo de ficha',
    description:'',
    testBase:'1d20',
    mosaicPreset:'tactical',
    bodyStressEnabled:false,
    identity:normalizeIdentityConfig(),
    modules:normalizeModuleConfig(),
    shared:true,
    fields:structuredClone(narrativeStarterFields).map((f,i)=>({...f,id:uid('f'+i)})),
    skills:[],
    rollButtons:[],
    abilities:[],
    masteries:[],
    resourceColors:{}
  };
}

export function createSheetBuilder({action,esc,report,onClose,onImport,confirmSync}){
  let mode='campaign'; // 'campaign' | 'template' | 'new-template'
  let templateId='';
  let templateVersion=0;
  let draft=null;
  let selected={kind:'model',id:''};
  let previewMode=false;
  let dirty=false;
  let host=null;
  let lastState=null;

  function open(state,target='campaign'){
    lastState=state;
    previewMode=false;
    dirty=false;
    if(target==='campaign'){
      mode='campaign';templateId='';templateVersion=0;
      draft=draftFromCampaign(state);
    }else if(target==='new'){
      mode='new-template';templateId='';templateVersion=0;
      draft=blankTemplateDraft();
    }else{
      const item=(state.sheetTemplates?.items||[]).find(t=>t.id===target);
      if(item){
        mode='template';templateId=item.id;templateVersion=item.version;
        draft=draftFromTemplate(item);
      }else{
        mode='campaign';templateId='';templateVersion=0;
        draft=draftFromCampaign(state);
      }
    }
    selected={kind:'model',id:''};
  }

  function groupsOf(){
    const map=new Map();
    for(const f of draft.fields){
      const g=f.group?.trim()||'Geral';
      if(!map.has(g))map.set(g,[]);
      map.get(g).push(f);
    }
    return [...map.entries()];
  }

  function currentItem(){
    if(selected.kind==='field')return draft.fields.find(f=>f.id===selected.id);
    if(selected.kind==='skill')return draft.skills.find(s=>s.id===selected.id);
    if(selected.kind==='roll')return draft.rollButtons.find(r=>r.id===selected.id);
    if(selected.kind==='ability')return draft.abilities.find(a=>a.id===selected.id);
    return null;
  }

  function renderPalette(state){
    const templates=state.sheetTemplates?.items||[];
    return '<aside class="sb-palette" aria-label="Paleta de blocos">'+
      '<div class="sb-palette-section"><h3>Campos da ficha</h3><div class="sb-block-grid">'+
      Object.entries(fieldTypeLabels).map(([type,label])=>
        '<button type="button" class="sb-block-btn" data-sb-add-field="'+type+'"><span aria-hidden="true">'+fieldTypeIcons[type]+'</span><span>'+label+'</span></button>'
      ).join('')+
      '</div></div>'+
      '<div class="sb-palette-section"><h3>Mecânicas</h3><div class="sb-block-grid">'+
      '<button type="button" class="sb-block-btn" data-sb-add-skill><span aria-hidden="true">★</span><span>Perícia padrão</span></button>'+
      '<button type="button" class="sb-block-btn" data-sb-add-roll><span aria-hidden="true">🎲</span><span>Botão de rolagem</span></button>'+
      '<button type="button" class="sb-block-btn" data-sb-add-ability><span aria-hidden="true">✦</span><span>Habilidade</span></button>'+
      '</div></div>'+
      '<div class="sb-palette-section sb-models-section"><div class="sb-section-row"><h3>Modelos</h3><button type="button" class="btn small ghost" data-sb-new-template title="Criar novo modelo adicional">+ Novo</button></div>'+
      '<div class="sb-model-list">'+
      '<button type="button" class="sb-model-item'+(mode==='campaign'?' is-active':'')+'" data-sb-load="campaign"><strong>Padrão da campanha</strong><small>Usado em novas fichas</small></button>'+
      templates.map(item=>'<button type="button" class="sb-model-item'+(mode==='template'&&templateId===item.id?' is-active':'')+'" data-sb-load="'+esc(item.id)+'"><strong>'+esc(item.name)+'</strong><small>'+item.fields.length+' campos · '+(item.shared?'Compartilhado':'Privado')+'</small></button>').join('')+
      '</div>'+
      '<button type="button" class="btn small ghost sb-import-btn" data-sb-import>↑ Importar JSON</button>'+
      '</div></aside>';
  }

  function renderFieldCard(field){
    const isSel=!previewMode&&selected.kind==='field'&&selected.id===field.id;
    const dragAttr=previewMode?'':' draggable="true" data-sb-drag="field:'+esc(field.id)+'" data-sb-drop="field:'+esc(field.id)+'"';
    const delBtn=previewMode?'':'<button type="button" class="sb-quick-del" data-sb-del="field:'+esc(field.id)+'" title="Remover campo" aria-label="Remover '+esc(field.label)+'">×</button>';
    const grip=previewMode?'':'<span class="sb-grip" aria-hidden="true" title="Arraste para mover">⋮⋮</span>';
    if(field.type==='number'){
      return '<div class="sb-field-tile sb-type-number'+(isSel?' is-selected':'')+'" data-sb-select="field:'+esc(field.id)+'"'+dragAttr+' tabindex="0">'+grip+delBtn+'<strong>'+esc(field.initial||'0')+'</strong><span>'+esc(field.label)+'</span></div>';
    }
    if(field.type==='counter'){
      const color=draft.resourceColors[field.id]||defaultResourceColor;
      const [now,max]=String(field.initial||'10/10').split('/');
      const pct=Number(max)>0?Math.max(0,Math.min(100,Math.round(Number(now)/Number(max)*100))):100;
      return '<div class="sb-field-row sb-type-counter'+(isSel?' is-selected':'')+'" data-sb-select="field:'+esc(field.id)+'"'+dragAttr+' tabindex="0">'+
        '<div class="sb-counter-head">'+grip+'<span>'+esc(field.label)+'</span><strong>'+esc(now||'0')+' / '+esc(max||'0')+'</strong>'+delBtn+'</div>'+
        '<div class="sb-meter"><i style="width:'+pct+'%;background:'+esc(color)+'"></i></div></div>';
    }
    if(field.type==='track'){
      const parsed=parseTrackValue(field.initial,5);
      const style=trackStyles[field.trackStyle]||trackStyles.dots;
      const pips=Array.from({length:parsed.max},(_,i)=>'<span class="sb-pip'+(i<parsed.value?' is-on':'')+'">'+(i<parsed.value?style.on:style.off)+'</span>').join('');
      return '<div class="sb-field-row sb-type-track'+(isSel?' is-selected':'')+'" data-sb-select="field:'+esc(field.id)+'"'+dragAttr+' tabindex="0">'+
        '<div class="sb-counter-head">'+grip+'<span>'+esc(field.label)+'</span><strong>'+parsed.value+' / '+parsed.max+'</strong>'+delBtn+'</div>'+
        '<div class="sb-track-pips">'+pips+'</div></div>';
    }
    if(field.type==='select'){
      const opts=Array.isArray(field.options)?field.options:[];
      return '<div class="sb-field-row sb-type-select'+(isSel?' is-selected':'')+'" data-sb-select="field:'+esc(field.id)+'"'+dragAttr+' tabindex="0">'+
        '<div class="sb-text-head">'+grip+'<strong>'+esc(field.label)+'</strong>'+(field.inHeader?'<small class="sb-badge">Cabeçalho</small>':'')+delBtn+'</div>'+
        '<p class="muted">▾ '+(opts.length?esc(opts.slice(0,4).join(' · '))+(opts.length>4?'…':''):'Sem opções definidas')+'</p></div>';
    }
    if(field.type==='check'){
      return '<div class="sb-field-row sb-type-check'+(isSel?' is-selected':'')+'" data-sb-select="field:'+esc(field.id)+'"'+dragAttr+' tabindex="0"><div class="sb-text-head">'+grip+'<label class="check"><input type="checkbox" disabled><span>'+esc(field.label)+'</span></label>'+(field.inHeader?'<small class="sb-badge">Cabeçalho</small>':'')+delBtn+'</div></div>';
    }
    return '<div class="sb-field-row sb-type-'+field.type+(isSel?' is-selected':'')+'" data-sb-select="field:'+esc(field.id)+'"'+dragAttr+' tabindex="0">'+
      '<div class="sb-text-head">'+grip+'<strong>'+esc(field.label)+'</strong>'+(field.inHeader?'<small class="sb-badge">Cabeçalho</small>':'')+delBtn+'</div>'+
      '<p class="muted">'+(field.initial?esc(field.initial):(field.type==='long'?'Bloco de texto longo preenchido pelo jogador…':'Texto curto…'))+'</p></div>';
  }

  function renderStage(){
    const groups=groupsOf();
    const previewState={fields:draft.fields};
    const previewChar={layout:draft.fields,values:Object.fromEntries(draft.fields.map(f=>[f.id,f.initial]))};
    const idCfg=normalizeIdentityConfig(draft.identity);
    const headerFields=draft.fields.filter(f=>f.inHeader);
    const idSel=!previewMode&&selected.kind==='identity';
    const identityHtml='<section class="sb-group-card sb-identity-card'+(idSel?' is-selected':'')+'" data-sb-select="identity:" tabindex="0">'+
      '<div class="sb-identity-preview">'+
      (idCfg.showPortrait?'<div class="sb-avatar-preview" aria-hidden="true">🖼</div>':'')+
      '<div class="sb-identity-copy"><strong>'+esc(idCfg.nameLabel)+' do personagem</strong>'+
      (idCfg.showConcept?'<p class="muted">'+esc(idCfg.conceptLabel)+'</p>':'')+
      (headerFields.length?'<div class="sb-header-chips">'+headerFields.map(f=>'<span class="sb-badge">'+esc(f.label)+': '+esc(f.initial||'—')+'</span>').join('')+'</div>':'<small class="muted">Clique aqui para editar rótulos de identidade, retrato e cabeçalho.</small>')+
      '</div></div></section>';
    const fieldsHtml=groups.length?groups.map(([groupName,items])=>{
      const numbers=items.filter(f=>f.type==='number');
      const others=items.filter(f=>f.type!=='number');
      const groupDrag=previewMode?'':' draggable="true" data-sb-drag="group:'+esc(groupName)+'"';
      const groupDrop=previewMode?'':' data-sb-drop-group="'+esc(groupName)+'"';
      return '<section class="sb-group-card"'+groupDrop+'><header class="sb-group-head"'+groupDrag+'><h3>'+(previewMode?'':'<span class="sb-grip" aria-hidden="true">⋮⋮</span> ')+esc(groupName)+'</h3><small>'+items.length+' '+(items.length===1?'campo':'campos')+'</small></header>'+
        (numbers.length?'<div class="sb-stat-grid">'+numbers.map(renderFieldCard).join('')+'</div>':'')+
        (others.length?'<div class="sb-row-stack">'+others.map(renderFieldCard).join('')+'</div>':'')+
        '</section>';
    }).join(''):'<div class="empty"><p>Nenhum campo adicionado. Clique em um bloco na paleta à esquerda para começar.</p></div>';

    const skillsHtml=draft.skills.length?'<section class="sb-group-card"><header class="sb-group-head"><h3>Perícias padrão</h3><small>Dado-base: '+esc(draft.testBase||'1d20')+'</small></header><div class="sb-row-stack">'+
      draft.skills.map(skill=>{
        const isSel=!previewMode&&selected.kind==='skill'&&selected.id===skill.id;
        const attr=draft.fields.find(f=>f.id===skill.attribute);
        const bonus=(Number(skill.bonus)||0)+(Number(skill.base)||0);
        const dragAttr=previewMode?'':' draggable="true" data-sb-drag="skill:'+esc(skill.id)+'" data-sb-drop="skill:'+esc(skill.id)+'"';
        const delBtn=previewMode?'':'<button type="button" class="sb-quick-del" data-sb-del="skill:'+esc(skill.id)+'" title="Remover">×</button>';
        return '<div class="sb-field-row sb-skill-preview'+(isSel?' is-selected':'')+'" data-sb-select="skill:'+esc(skill.id)+'"'+dragAttr+' tabindex="0"><div class="sb-row-lead">'+(previewMode?'':'<span class="sb-grip" aria-hidden="true">⋮⋮</span>')+'<div><strong>'+(skill.favorite?'★ ':'')+esc(skill.name)+'</strong>'+(attr?'<small class="muted"> · '+esc(attr.label)+'</small>':'')+'</div></div><span class="sb-roll-chip">Rolar '+(bonus>=0?'+':'')+bonus+'</span>'+delBtn+'</div>';
      }).join('')+'</div></section>':'';

    const rollsHtml=draft.rollButtons.length?'<section class="sb-group-card"><header class="sb-group-head"><h3>Rolagens rápidas</h3><small>'+draft.rollButtons.length+'</small></header><div class="sb-row-stack">'+
      draft.rollButtons.map(roll=>{
        const isSel=!previewMode&&selected.kind==='roll'&&selected.id===roll.id;
        const dragAttr=previewMode?'':' draggable="true" data-sb-drag="roll:'+esc(roll.id)+'" data-sb-drop="roll:'+esc(roll.id)+'"';
        const delBtn=previewMode?'':'<button type="button" class="sb-quick-del" data-sb-del="roll:'+esc(roll.id)+'" title="Remover">×</button>';
        return '<div class="sb-field-row sb-roll-preview'+(isSel?' is-selected':'')+'" data-sb-select="roll:'+esc(roll.id)+'"'+dragAttr+' tabindex="0"><div class="sb-row-lead">'+(previewMode?'':'<span class="sb-grip" aria-hidden="true">⋮⋮</span>')+'<div class="sb-roll-meta"><strong>🎲 '+esc(roll.name)+'</strong><small class="muted">'+esc(displaySheetFormula(roll.formula,previewState,previewChar))+'</small></div></div>'+delBtn+'</div>';
      }).join('')+'</div></section>':'';

    const abilitiesHtml=draft.abilities.length?'<section class="sb-group-card"><header class="sb-group-head"><h3>Habilidades iniciais</h3><small>'+draft.abilities.length+'</small></header><div class="sb-row-stack">'+
      draft.abilities.map(ab=>{
        const isSel=!previewMode&&selected.kind==='ability'&&selected.id===ab.id;
        const dragAttr=previewMode?'':' draggable="true" data-sb-drag="ability:'+esc(ab.id)+'" data-sb-drop="ability:'+esc(ab.id)+'"';
        const delBtn=previewMode?'':'<button type="button" class="sb-quick-del" data-sb-del="ability:'+esc(ab.id)+'" title="Remover">×</button>';
        return '<div class="sb-field-row'+(isSel?' is-selected':'')+'" data-sb-select="ability:'+esc(ab.id)+'"'+dragAttr+' tabindex="0"><div class="sb-text-head">'+(previewMode?'':'<span class="sb-grip" aria-hidden="true">⋮⋮</span>')+'<strong>✦ '+esc(ab.name)+'</strong>'+delBtn+'</div><p class="muted">'+esc(ab.description||'Sem descrição.')+'</p></div>';
      }).join('')+'</div></section>':'';

    return '<section class="sb-stage'+(previewMode?' is-preview':'')+'" aria-label="Pré-visualização ao vivo da ficha">'+
      '<div class="sb-preview-banner">'+(previewMode?'<strong>Prévia como Jogador</strong><span>É assim que os jogadores verão as novas fichas criadas com este modelo.</span>':'<strong>Palco de edição</strong><span>Clique para configurar ou arraste blocos e seções para reorganizar livremente.</span>')+
      '<span class="count-tag">Dado-base: '+esc(draft.testBase||'1d20')+'</span>'+(draft.bodyStressEnabled?'<span class="count-tag is-live">Estresse ativo</span>':'')+(draft.modules?.companions?.enabled?'<span class="count-tag is-live">Pets ativo</span>':'')+'</div>'+
      '<div class="sb-canvas-grid">'+identityHtml+fieldsHtml+skillsHtml+rollsHtml+abilitiesHtml+'</div></section>';
  }

  function renderInspector(){
    const item=currentItem();
    const groupNames=[...new Set(draft.fields.map(f=>f.group?.trim()||'Geral').concat(['Identidade','Atributos','Recursos','Combate','Notas','Equipamento']))];
    const numFields=draft.fields.filter(f=>f.type==='number');
    let body='';
    if(selected.kind==='identity'){
      const idCfg=normalizeIdentityConfig(draft.identity);
      body='<div class="sb-inspector-head"><h3>🪪 Cabeçalho & Identidade</h3><button type="button" class="btn small ghost" data-sb-select="model:">⚙ Regras</button></div><div class="sb-form">'+
        '<label>Rótulo do nome<input type="text" data-sb-identity="nameLabel" value="'+esc(idCfg.nameLabel)+'" maxlength="40" placeholder="Ex.: Nome, Codinome, Personagem"></label>'+
        '<label class="check"><input type="checkbox" data-sb-identity-check="showConcept" '+(idCfg.showConcept?'checked':'')+'> Exibir subtítulo (Conceito / Classe)</label>'+
        (idCfg.showConcept?'<label>Rótulo do subtítulo<input type="text" data-sb-identity="conceptLabel" value="'+esc(idCfg.conceptLabel)+'" maxlength="40" placeholder="Ex.: Classe, Arquétipo, Clã, Ocupação"></label>':'')+
        '<label class="check"><input type="checkbox" data-sb-identity-check="showPortrait" '+(idCfg.showPortrait?'checked':'')+'> Exibir retrato na ficha (suporta múltiplos retratos)</label>'+
        '<p class="muted">Dica: para colocar <strong>Idade</strong>, <strong>Linhagem</strong> ou <strong>Facção</strong> no cabeçalho ao lado do retrato, crie um campo de Texto, Número ou Lista e marque <strong>"Exibir no cabeçalho"</strong>.</p>'+
        '</div>';
    }else if(!item||selected.kind==='model'){
      const mods=normalizeModuleConfig(draft.modules);
      const moduleRows=Object.entries(mods).map(([key,cfg])=>
        '<div class="sb-module-row"><label class="check"><input type="checkbox" data-sb-mod-check="'+key+'" '+(cfg.enabled?'checked':'')+'><span>'+esc(cfg.label)+'</span></label>'+
        (cfg.enabled?'<input type="text" data-sb-mod-label="'+key+'" value="'+esc(cfg.label)+'" maxlength="40" aria-label="Nome do módulo '+esc(key)+'">':'')+'</div>'
      ).join('');
      body='<div class="sb-inspector-head"><h3>⚙ Regras do modelo</h3></div><div class="sb-form">'+
        (mode!=='campaign'?'<label>Nome do modelo<input type="text" data-sb-model="name" value="'+esc(draft.name)+'" maxlength="80" placeholder="Ex.: Investigador, Monstro, Nave"></label><label>Descrição<textarea data-sb-model="description" rows="2" maxlength="500" placeholder="Para que serve este modelo?">'+esc(draft.description)+'</textarea></label>':'<p class="muted">Este é o <strong>modelo padrão da campanha</strong>. Ao salvar, você poderá escolher se deseja sincronizar as fichas já criadas ou manter campos antigos nelas.</p>')+
        '<label>Dado-base dos testes<input type="text" data-sb-model="testBase" value="'+esc(draft.testBase||'1d20')+'" list="sb-dice-presets" placeholder="Ex.: 1d20, 2d6, 1d100"><datalist id="sb-dice-presets">'+testBasePresets.map(d=>'<option value="'+d+'">').join('')+'</datalist></label>'+
        '<div class="sb-preset-pills">'+testBasePresets.slice(0,5).map(d=>'<button type="button" class="btn small '+(draft.testBase===d?'primary':'ghost')+'" data-sb-set-base="'+d+'">'+d+'</button>').join('')+'</div>'+
        '<label>Layout inicial do Mosaico<select data-sb-model="mosaicPreset">'+Object.values(bentoPresets).map(p=>'<option value="'+esc(p.id)+'" '+((draft.mosaicPreset||'tactical')===p.id?'selected':'')+'>'+esc(p.label)+'</option>').join('')+'</select><small class="muted">Ponto de partida das fichas novas; cada jogador continua livre para personalizar.</small></label>'+
        '<label class="check"><input type="checkbox" data-sb-model-check="bodyStressEnabled" '+(draft.bodyStressEnabled?'checked':'')+'> Ativar estresse corporal por padrão</label>'+
        '<fieldset class="sb-modules-box"><legend>Módulos da ficha</legend>'+moduleRows+'</fieldset>'+
        (mode!=='campaign'?'<label class="check"><input type="checkbox" data-sb-model-check="shared" '+(draft.shared?'checked':'')+'> Disponível para jogadores criarem fichas</label>':'')+
        (mode==='template'?'<div class="sb-inspector-actions"><button type="button" class="btn small" data-sb-promote>Definir como padrão da campanha</button><button type="button" class="btn small ghost danger" data-sb-delete-template>Excluir modelo</button></div>':'')+
        '</div>';
    }else if(selected.kind==='field'){
      const isCounter=item.type==='counter',isTrack=item.type==='track',isSelect=item.type==='select';
      const [cNow,cMax]=isCounter?String(item.initial||'10/10').split('/'):['',''];
      const trackVal=isTrack?parseTrackValue(item.initial,5):{value:0,max:5};
      const canHeader=['text','number','select','check'].includes(item.type);
      body='<div class="sb-inspector-head"><h3>Editar campo</h3><button type="button" class="btn small ghost" data-sb-select="model:">⚙ Regras</button></div><div class="sb-form">'+
        '<label>Nome do campo<input type="text" data-sb-prop="label" value="'+esc(item.label)+'" maxlength="80"></label>'+
        '<label>Seção / Grupo<input type="text" data-sb-prop="group" value="'+esc(item.group||'Geral')+'" list="sb-group-list" maxlength="80"><datalist id="sb-group-list">'+groupNames.map(g=>'<option value="'+esc(g)+'">').join('')+'</datalist></label>'+
        '<label>Tipo<select data-sb-prop="type">'+Object.entries(fieldTypeLabels).map(([t,l])=>'<option value="'+t+'" '+(item.type===t?'selected':'')+'>'+l+'</option>').join('')+'</select></label>'+
        (canHeader?'<label class="check"><input type="checkbox" data-sb-prop-check="inHeader" '+(item.inHeader?'checked':'')+'> Exibir no cabeçalho da ficha</label>':'')+
        (isCounter
          ?'<div class="form-grid"><label>Inicial<input type="number" data-sb-counter="now" value="'+esc(cNow||'10')+'" min="0" max="1000000"></label><label>Máximo<input type="number" data-sb-counter="max" value="'+esc(cMax||'10')+'" min="0" max="1000000"></label></div>'+
           '<label class="sb-color-row"><span>Cor da barra</span><input type="color" data-sb-resource-color value="'+esc(draft.resourceColors[item.id]||defaultResourceColor)+'"></label>'
          :isTrack
            ?'<div class="form-grid"><label>Marcadas<input type="number" data-sb-track="now" value="'+trackVal.value+'" min="0" max="20"></label><label>Total de caixas<input type="number" data-sb-track="max" value="'+trackVal.max+'" min="1" max="20"></label></div>'+
             '<label>Estilo visual<select data-sb-prop="trackStyle">'+Object.entries(trackStyles).map(([k,v])=>'<option value="'+k+'" '+((item.trackStyle||'dots')===k?'selected':'')+'>'+esc(v.on+' '+v.off+' '+v.label)+'</option>').join('')+'</select></label>'
          :isSelect
            ?'<label>Opções (uma por linha)<textarea data-sb-select-options rows="4" placeholder="Ex.:\nHumano\nElfo\nAnão">'+esc((item.options||[]).join('\n'))+'</textarea></label>'+
             '<label>Opção inicial<select data-sb-prop="initial"><option value="">Nenhuma</option>'+(item.options||[]).map(o=>'<option value="'+esc(o)+'" '+(item.initial===o?'selected':'')+'>'+esc(o)+'</option>').join('')+'</select></label>'
          :item.type==='number'
            ?'<label>Valor inicial<input type="number" data-sb-prop="initial" value="'+esc(item.initial||'0')+'" step="1"></label>'
            :item.type==='check'?'<p class="muted">Começa desmarcado nas novas fichas.</p>'
            :'<label>Texto inicial (opcional)<input type="text" data-sb-prop="initial" value="'+esc(item.initial||'')+'" maxlength="400"></label>')+
        '<div class="sb-inspector-actions"><button type="button" class="btn small" data-sb-dup="field:'+esc(item.id)+'">Duplicar</button><button type="button" class="btn small ghost danger" data-sb-del="field:'+esc(item.id)+'">Remover</button></div></div>';
    }else if(selected.kind==='skill'){
      body='<div class="sb-inspector-head"><h3>Editar perícia</h3><button type="button" class="btn small ghost" data-sb-select="model:">⚙ Regras</button></div><div class="sb-form">'+
        '<label>Nome da perícia<input type="text" data-sb-prop="name" value="'+esc(item.name)+'" maxlength="80"></label>'+
        '<label>Atributo vinculado<select data-sb-prop="attribute"><option value="">Nenhum (valor fixo)</option>'+numFields.map(f=>'<option value="'+esc(f.id)+'" '+(item.attribute===f.id?'selected':'')+'>'+esc(f.label)+'</option>').join('')+'</select></label>'+
        '<label>Bônus inicial<input type="number" data-sb-prop="bonus" value="'+esc(item.bonus||0)+'" min="-999" max="999"></label>'+
        '<label class="check"><input type="checkbox" data-sb-prop-check="favorite" '+(item.favorite?'checked':'')+'> Destacar como favorita</label>'+
        '<div class="sb-inspector-actions"><button type="button" class="btn small ghost danger" data-sb-del="skill:'+esc(item.id)+'">Remover perícia</button></div></div>';
    }else if(selected.kind==='roll'){
      const previewState={fields:draft.fields};
      const previewChar={layout:draft.fields,values:Object.fromEntries(draft.fields.map(f=>[f.id,f.initial]))};
      body='<div class="sb-inspector-head"><h3>Editar rolagem</h3><button type="button" class="btn small ghost" data-sb-select="model:">⚙ Regras</button></div><div class="sb-form">'+
        '<label>Nome do botão<input type="text" data-sb-prop="name" value="'+esc(item.name)+'" maxlength="80"></label>'+
        '<label>Fórmula<input type="text" data-sb-prop="formula" value="'+esc(item.formula)+'" maxlength="240" placeholder="Ex.: 1d20 + @{atributo}"></label>'+
        (numFields.length?'<div class="sb-formula-chips"><small class="muted">Inserir atributo na fórmula:</small><div>'+numFields.map(f=>'<button type="button" class="btn small ghost" data-sb-insert-attr="'+esc(f.id)+'">+ '+esc(f.label)+'</button>').join('')+'</div></div>':'')+
        '<div class="formula-preview">Prévia: '+esc(displaySheetFormula(item.formula,previewState,previewChar))+'</div>'+
        '<div class="sb-inspector-actions"><button type="button" class="btn small ghost danger" data-sb-del="roll:'+esc(item.id)+'">Remover rolagem</button></div></div>';
    }else if(selected.kind==='ability'){
      body='<div class="sb-inspector-head"><h3>Editar habilidade</h3><button type="button" class="btn small ghost" data-sb-select="model:">⚙ Regras</button></div><div class="sb-form">'+
        '<label>Nome<input type="text" data-sb-prop="name" value="'+esc(item.name)+'" maxlength="80"></label>'+
        '<label>Descrição<textarea data-sb-prop="description" rows="6" maxlength="4000">'+esc(item.description||'')+'</textarea></label>'+
        '<div class="sb-inspector-actions"><button type="button" class="btn small ghost danger" data-sb-del="ability:'+esc(item.id)+'">Remover habilidade</button></div></div>';
    }
    return '<aside class="sb-inspector" aria-label="Inspetor de propriedades">'+body+'</aside>';
  }

  function renderInner(state){
    lastState=state;
    if(!draft)open(state,'campaign');
    const title=mode==='campaign'?'Padrão da campanha':(draft.name||'Novo modelo');
    return '<header class="sb-topbar"><div class="sb-topbar-left"><button type="button" class="btn small ghost" data-sb-close>‹ Voltar às fichas</button><div><h1>Estúdio de Fichas</h1><small class="muted">'+esc(title)+(dirty?' · Alterações não salvas':'')+'</small></div></div>'+
      '<div class="actions"><button type="button" class="btn small '+(previewMode?'primary':'')+'" data-sb-preview aria-pressed="'+previewMode+'">'+(previewMode?'Voltar à edição':'Prévia Jogador')+'</button><button type="button" class="btn small ghost" data-sb-export>Exportar JSON</button><button type="button" class="btn small primary" data-sb-save>'+(mode==='campaign'?'Salvar padrão da campanha':mode==='new-template'?'Criar modelo':'Salvar modelo')+'</button></div></header>'+
      '<div class="sb-workspace">'+renderPalette(state)+renderStage()+renderInspector()+'</div>';
  }

  function render(state){
    return '<section class="sheet-builder" data-sheet-builder>'+renderInner(state)+'</section>';
  }

  function redraw(){
    if(!host||!lastState)return;
    const container=host.querySelector('[data-sheet-builder]');
    if(container)container.innerHTML=renderInner(lastState);
  }

  async function save(promoteToCampaign=false){
    if(!draft.fields.length){report('Adicione pelo menos um campo ao modelo antes de salvar.');return;}
    const emptyField=draft.fields.find(f=>!String(f.label||'').trim());
    if(emptyField){selected={kind:'field',id:emptyField.id};redraw();report('Informe um nome para todos os campos antes de salvar.');return;}
    const normalizedFields=draft.fields.map(f=>{
      if(f.type==='counter'){
        const [rawNow,rawMax]=String(f.initial||'10/10').split('/');
        const max=Math.max(0,Math.min(1000000,Math.trunc(Number(rawMax)||0)));
        const now=Math.max(0,Math.min(max,Math.trunc(Number(rawNow)||0)));
        return {...f,initial:now+'/'+max};
      }
      if(f.type==='track'){
        const parsed=parseTrackValue(f.initial,5);
        return {...f,initial:parsed.value+'/'+parsed.max,trackStyle:f.trackStyle||'dots'};
      }
      if(f.type==='select'){
        const options=[...new Set((Array.isArray(f.options)?f.options:[]).map(v=>String(v||'').trim()).filter(Boolean))].slice(0,30);
        return {...f,options:options.length?options:['Opção 1'],initial:options.includes(f.initial)?f.initial:''};
      }
      return f;
    });
    draft.fields=normalizedFields;
    const numIds=new Set(normalizedFields.filter(f=>f.type==='number').map(f=>f.id));
    const cleanSkills=draft.skills.map(s=>s.attribute&&!numIds.has(s.attribute)?{...s,attribute:''}:s);
    const cleanMasteries=(draft.masteries||[]).filter(m=>numIds.has(m.attributeId));
    const starter={skills:cleanSkills,abilities:draft.abilities,rollButtons:draft.rollButtons,masteries:cleanMasteries,testBase:draft.testBase||'1d20',mosaicPreset:draft.mosaicPreset||'tactical',resourceColors:draft.resourceColors,bodyStressEnabled:Boolean(draft.bodyStressEnabled),identity:normalizeIdentityConfig(draft.identity),modules:normalizeModuleConfig(draft.modules)};
    if(mode==='campaign'||promoteToCampaign){
      let syncExisting=false;
      const existingCount=(lastState.characters||[]).length;
      if(existingCount>0&&typeof confirmSync==='function'){
        const nextIds=new Set(normalizedFields.map(f=>f.id));
        const removedNames=(lastState.fields||[]).filter(f=>!nextIds.has(f.id)).map(f=>f.label);
        const choice=await confirmSync({characterCount:existingCount,removedNames});
        if(!choice)return;
        syncExisting=choice==='sync';
      }
      const row=await action('schema',{fields:normalizedFields,expectedVersion:lastState.sheetModelVersion||0,starter,syncExisting});
      if(row?.state)lastState=row.state;
      dirty=false;
      if(promoteToCampaign){mode='campaign';templateId='';templateVersion=0;report(syncExisting?'Modelo definido como padrão e sincronizado com as fichas.':'Modelo definido como padrão da campanha.');}
      else report(syncExisting?'Modelo padrão salvo e sincronizado com as fichas existentes.':'Modelo padrão da campanha salvo.');
      return;
    }
    const payload={name:draft.name.trim()||'Modelo sem nome',description:draft.description||'',fields:normalizedFields,skills:cleanSkills,abilities:draft.abilities,rollButtons:draft.rollButtons,masteries:cleanMasteries,testBase:draft.testBase||'1d20',mosaicPreset:draft.mosaicPreset||'tactical',resourceColors:draft.resourceColors,bodyStressEnabled:Boolean(draft.bodyStressEnabled),identity:normalizeIdentityConfig(draft.identity),modules:normalizeModuleConfig(draft.modules)};
    if(mode==='new-template'){
      const row=await action('sheetTemplateSave',{template:payload,shared:Boolean(draft.shared)});
      if(row?.state){
        lastState=row.state;
        const created=row.state.sheetTemplates?.items?.at(-1);
        if(created){mode='template';templateId=created.id;templateVersion=created.version;}
      }
      dirty=false;
      report('Novo modelo salvo na biblioteca da campanha.');
      return;
    }
    const row=await action('sheetTemplateUpdate',{id:templateId,expectedVersion:templateVersion,template:payload,shared:Boolean(draft.shared)});
    if(row?.state){
      lastState=row.state;
      const updated=row.state.sheetTemplates?.items?.find(t=>t.id===templateId);
      if(updated)templateVersion=updated.version;
    }
    dirty=false;
    report('Modelo atualizado.');
  }

  function mount(root,state){
    host=root;lastState=state;
    const el=root.querySelector('[data-sheet-builder]');
    if(!el)return;
    el.addEventListener('click',async event=>{
      const t=event.target;
      if(t.closest('[data-sb-close]')){onClose();return;}
      if(t.closest('[data-sb-preview]')){previewMode=!previewMode;redraw();return;}
      if(t.closest('[data-sb-export]')){
        try{downloadSheetTemplate({name:draft.name||'Modelo',description:draft.description||'',fields:draft.fields,skills:draft.skills,abilities:draft.abilities,rollButtons:draft.rollButtons,masteries:[],testBase:draft.testBase,resourceColors:draft.resourceColors,bodyStressEnabled:draft.bodyStressEnabled});}
        catch(err){report(err.message);}
        return;
      }
      if(t.closest('[data-sb-import]')){onImport();return;}
      if(t.closest('[data-sb-save]')){try{await save(false);}catch(err){report(err.message);}return;}
      if(t.closest('[data-sb-promote]')){try{await save(true);}catch(err){report(err.message);}return;}
      if(t.closest('[data-sb-delete-template]')&&mode==='template'){
        try{await action('sheetTemplateDelete',{id:templateId,expectedVersion:templateVersion});open(lastState,'campaign');redraw();report('Modelo excluído.');}
        catch(err){report(err.message);}
        return;
      }
      if(t.closest('[data-sb-new-template]')){open(lastState,'new');redraw();return;}
      const loadBtn=t.closest('[data-sb-load]');
      if(loadBtn){open(lastState,loadBtn.dataset.sbLoad);redraw();return;}

      const addField=t.closest('[data-sb-add-field]');
      if(addField){
        const type=addField.dataset.sbAddField;
        const field={
          id:uid('f'),type,
          label:type==='number'?'Novo atributo':type==='counter'?'Novo recurso':type==='track'?'Nova trilha':type==='select'?'Nova lista':type==='check'?'Nova marcação':'Novo campo',
          group:type==='number'?'Atributos':type==='counter'||type==='track'?'Recursos':'Geral',
          initial:type==='number'?'0':type==='counter'?'10/10':type==='track'?'0/5':type==='check'?'false':'',
          ...(type==='track'?{trackStyle:'dots'}:{}),
          ...(type==='select'?{options:['Opção 1','Opção 2']}:{})
        };
        draft.fields.push(field);
        if(type==='counter')draft.resourceColors[field.id]=defaultResourceColor;
        selected={kind:'field',id:field.id};previewMode=false;dirty=true;redraw();return;
      }
      if(t.closest('[data-sb-add-skill]')){
        const attr=draft.fields.find(f=>f.type==='number')?.id||'';
        const skill={id:uid('sk'),name:'Nova perícia',attribute:attr,base:0,bonus:0,other:0,favorite:false};
        draft.skills.push(skill);selected={kind:'skill',id:skill.id};previewMode=false;dirty=true;redraw();return;
      }
      if(t.closest('[data-sb-add-roll]')){
        const attr=draft.fields.find(f=>f.type==='number');
        const roll={id:uid('rl'),name:'Nova rolagem',formula:(draft.testBase||'1d20')+(attr?'+@{'+attr.id+'}':'')};
        draft.rollButtons.push(roll);selected={kind:'roll',id:roll.id};previewMode=false;dirty=true;redraw();return;
      }
      if(t.closest('[data-sb-add-ability]')){
        const ab={id:uid('ab'),name:'Nova habilidade',description:''};
        draft.abilities.push(ab);selected={kind:'ability',id:ab.id};previewMode=false;dirty=true;redraw();return;
      }
      const setBase=t.closest('[data-sb-set-base]');
      if(setBase){draft.testBase=setBase.dataset.sbSetBase;dirty=true;redraw();return;}

      const insertAttr=t.closest('[data-sb-insert-attr]');
      if(insertAttr&&selected.kind==='roll'){
        const item=currentItem();
        if(item){
          const cur=item.formula.trim();
          item.formula=cur+(cur&&!/[+-]$/.test(cur)?'+':'')+'@{'+insertAttr.dataset.sbInsertAttr+'}';
          dirty=true;redraw();
        }
        return;
      }

      const moveBtn=t.closest('[data-sb-move]');
      if(moveBtn){
        const [kind,id,stepStr]=moveBtn.dataset.sbMove.split(':'),step=Number(stepStr);
        if(kind==='field'){
          const idx=draft.fields.findIndex(f=>f.id===id),next=idx+step;
          if(idx>=0&&next>=0&&next<draft.fields.length){
            const [item]=draft.fields.splice(idx,1);draft.fields.splice(next,0,item);dirty=true;redraw();
          }
        }
        return;
      }
      const dupBtn=t.closest('[data-sb-dup]');
      if(dupBtn){
        const [kind,id]=dupBtn.dataset.sbDup.split(':');
        if(kind==='field'){
          const idx=draft.fields.findIndex(f=>f.id===id);
          if(idx>=0){
            const copy={...structuredClone(draft.fields[idx]),id:uid('f'),label:draft.fields[idx].label+' (cópia)'};
            draft.fields.splice(idx+1,0,copy);
            if(draft.resourceColors[id])draft.resourceColors[copy.id]=draft.resourceColors[id];
            selected={kind:'field',id:copy.id};dirty=true;redraw();
          }
        }
        return;
      }
      const delBtn=t.closest('[data-sb-del]');
      if(delBtn){
        const [kind,id]=delBtn.dataset.sbDel.split(':');
        if(kind==='field'){
          draft.fields=draft.fields.filter(f=>f.id!==id);
          delete draft.resourceColors[id];
          draft.skills=draft.skills.map(s=>s.attribute===id?{...s,attribute:''}:s);
          draft.masteries=(draft.masteries||[]).filter(m=>m.attributeId!==id);
        }
        else if(kind==='skill')draft.skills=draft.skills.filter(s=>s.id!==id);
        else if(kind==='roll')draft.rollButtons=draft.rollButtons.filter(r=>r.id!==id);
        else if(kind==='ability')draft.abilities=draft.abilities.filter(a=>a.id!==id);
        if(selected.id===id)selected={kind:'model',id:''};
        dirty=true;redraw();return;
      }
      const selNode=t.closest('[data-sb-select]');
      if(selNode){
        const [kind,id]=selNode.dataset.sbSelect.split(':');
        selected={kind:kind||'model',id:id||''};redraw();
      }
    });

    el.addEventListener('input',event=>{
      const t=event.target;
      const syncStage=()=>{const stage=el.querySelector('.sb-stage');if(stage)stage.outerHTML=renderStage();};
      if(t.dataset.sbModel){draft[t.dataset.sbModel]=t.value;dirty=true;syncStage();return;}
      if(t.dataset.sbModelCheck){draft[t.dataset.sbModelCheck]=t.checked;dirty=true;redraw();return;}
      if(t.dataset.sbIdentity){draft.identity=normalizeIdentityConfig({...draft.identity,[t.dataset.sbIdentity]:t.value});dirty=true;syncStage();return;}
      if(t.dataset.sbIdentityCheck){draft.identity=normalizeIdentityConfig({...draft.identity,[t.dataset.sbIdentityCheck]:t.checked});dirty=true;redraw();return;}
      if(t.dataset.sbModCheck){const k=t.dataset.sbModCheck;draft.modules=normalizeModuleConfig({...draft.modules,[k]:{...(draft.modules?.[k]||{}),enabled:t.checked}});dirty=true;redraw();return;}
      if(t.dataset.sbModLabel){const k=t.dataset.sbModLabel;draft.modules=normalizeModuleConfig({...draft.modules,[k]:{...(draft.modules?.[k]||{}),label:t.value}});dirty=true;syncStage();return;}
      const item=currentItem();
      if(!item)return;
      if(t.dataset.sbProp){
        const prop=t.dataset.sbProp;
        item[prop]=prop==='bonus'?Number(t.value)||0:t.value;
        if(prop==='type'){
          if(t.value==='counter'){item.initial='10/10';draft.resourceColors[item.id]||=defaultResourceColor;delete item.options;delete item.trackStyle;delete item.inHeader;}
          else if(t.value==='track'){item.initial='0/5';item.trackStyle='dots';delete item.options;delete item.inHeader;}
          else if(t.value==='select'){item.options=item.options?.length?item.options:['Opção 1','Opção 2'];item.initial='';delete item.trackStyle;}
          else if(t.value==='number'){item.initial='0';delete item.options;delete item.trackStyle;}
          else if(t.value==='check'){item.initial='false';delete item.options;delete item.trackStyle;}
          else{item.initial='';delete item.options;delete item.trackStyle;if(t.value==='long')delete item.inHeader;}
          dirty=true;redraw();return;
        }
        dirty=true;
        if(prop==='attribute'||prop==='trackStyle')redraw();
        else{
          syncStage();
          if(selected.kind==='roll'&&prop==='formula'){
            const previewBox=el.querySelector('.formula-preview');
            if(previewBox){
              const ps={fields:draft.fields},pc={layout:draft.fields,values:Object.fromEntries(draft.fields.map(f=>[f.id,f.initial]))};
              previewBox.textContent='Prévia: '+displaySheetFormula(item.formula,ps,pc);
            }
          }
        }
        return;
      }
      if(t.dataset.sbPropCheck){item[t.dataset.sbPropCheck]=t.checked;dirty=true;redraw();return;}
      if(t.dataset.sbCounter){
        const [now,max]=String(item.initial||'10/10').split('/');
        const nextNow=t.dataset.sbCounter==='now'?t.value:now;
        const nextMax=t.dataset.sbCounter==='max'?t.value:max;
        item.initial=(nextNow||'0')+'/'+(nextMax||'0');
        dirty=true;syncStage();return;
      }
      if(t.dataset.sbTrack){
        const parsed=parseTrackValue(item.initial,5);
        const nextMax=t.dataset.sbTrack==='max'?Math.max(1,Math.min(20,Math.trunc(Number(t.value)||1))):parsed.max;
        const nextNow=t.dataset.sbTrack==='now'?Math.max(0,Math.min(nextMax,Math.trunc(Number(t.value)||0))):Math.min(parsed.value,nextMax);
        item.initial=nextNow+'/'+nextMax;
        dirty=true;syncStage();return;
      }
      if(t.hasAttribute('data-sb-select-options')){
        item.options=t.value.split(/\r?\n/).map(v=>v.trim().slice(0,60)).filter(Boolean).slice(0,30);
        dirty=true;syncStage();return;
      }
      if(t.hasAttribute('data-sb-resource-color')){
        draft.resourceColors[item.id]=t.value;dirty=true;syncStage();
      }
    });

    el.addEventListener('change',event=>{
      const t=event.target;
      if(t.dataset.sbModel||t.dataset.sbProp||t.dataset.sbCounter||t.dataset.sbTrack||t.dataset.sbIdentity||t.dataset.sbModLabel||t.hasAttribute('data-sb-select-options'))redraw();
    });

    // Drag & Drop for fields, sections, skills, rolls and abilities
    let dragPayload=null;
    const clearDropMarks=()=>{for(const n of el.querySelectorAll?.('.is-dragging,.is-drop-target')||[])n.classList?.remove('is-dragging','is-drop-target');};

    function reorderList(list,fromId,toId){
      const from=list.findIndex(x=>x.id===fromId),to=list.findIndex(x=>x.id===toId);
      if(from<0||to<0||from===to)return false;
      const [moved]=list.splice(from,1);
      list.splice(to,0,moved);
      return true;
    }

    el.addEventListener('dragstart',event=>{
      if(previewMode)return;
      const node=event.target.closest?.('[data-sb-drag]');
      if(!node)return;
      const raw=node.dataset.sbDrag,split=raw.indexOf(':');
      dragPayload={kind:raw.slice(0,split),id:raw.slice(split+1)};
      node.classList?.add('is-dragging');
      if(event.dataTransfer){event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('text/plain',raw);}
    });

    el.addEventListener('dragover',event=>{
      if(!dragPayload||previewMode)return;
      const itemTarget=event.target.closest?.('[data-sb-drop]');
      const groupTarget=event.target.closest?.('[data-sb-drop-group]');
      if(dragPayload.kind==='group'&&groupTarget){
        event.preventDefault();
        clearDropMarks();
        groupTarget.classList?.add('is-drop-target');
        return;
      }
      if(itemTarget){
        const raw=itemTarget.dataset.sbDrop,split=raw.indexOf(':'),targetKind=raw.slice(0,split);
        if(targetKind===dragPayload.kind){
          event.preventDefault();
          clearDropMarks();
          itemTarget.classList?.add('is-drop-target');
          return;
        }
      }
      if(dragPayload.kind==='field'&&groupTarget){
        event.preventDefault();
        clearDropMarks();
        groupTarget.classList?.add('is-drop-target');
      }
    });

    el.addEventListener('drop',event=>{
      if(!dragPayload||previewMode)return;
      event.preventDefault();
      const payload=dragPayload;
      dragPayload=null;
      clearDropMarks();
      const itemTarget=event.target.closest?.('[data-sb-drop]');
      const groupTarget=event.target.closest?.('[data-sb-drop-group]');

      if(payload.kind==='group'&&groupTarget){
        const targetGroup=groupTarget.dataset.sbDropGroup;
        if(!targetGroup||targetGroup===payload.id)return;
        const moving=draft.fields.filter(f=>(f.group?.trim()||'Geral')===payload.id);
        const rest=draft.fields.filter(f=>(f.group?.trim()||'Geral')!==payload.id);
        const insertAt=rest.findIndex(f=>(f.group?.trim()||'Geral')===targetGroup);
        if(insertAt<0)return;
        rest.splice(insertAt,0,...moving);
        draft.fields=rest;dirty=true;redraw();
        return;
      }
      if(itemTarget){
        const raw=itemTarget.dataset.sbDrop,split=raw.indexOf(':'),targetKind=raw.slice(0,split),targetId=raw.slice(split+1);
        if(targetKind===payload.kind&&targetId!==payload.id){
          if(payload.kind==='field'){
            const moved=draft.fields.find(f=>f.id===payload.id),target=draft.fields.find(f=>f.id===targetId);
            if(moved&&target){
              moved.group=target.group;
              reorderList(draft.fields,payload.id,targetId);
              selected={kind:'field',id:moved.id};dirty=true;redraw();
            }
          }else if(payload.kind==='skill'&&reorderList(draft.skills,payload.id,targetId)){dirty=true;redraw();}
          else if(payload.kind==='roll'&&reorderList(draft.rollButtons,payload.id,targetId)){dirty=true;redraw();}
          else if(payload.kind==='ability'&&reorderList(draft.abilities,payload.id,targetId)){dirty=true;redraw();}
          return;
        }
      }
      if(payload.kind==='field'&&groupTarget){
        const targetGroup=groupTarget.dataset.sbDropGroup;
        const moved=draft.fields.find(f=>f.id===payload.id);
        if(moved&&targetGroup&&(moved.group?.trim()||'Geral')!==targetGroup){
          moved.group=targetGroup;
          selected={kind:'field',id:moved.id};dirty=true;redraw();
        }
      }
    });

    el.addEventListener('dragend',()=>{dragPayload=null;clearDropMarks();});
  }

  return {open,render,mount,get isDirty(){return dirty;}};
}
