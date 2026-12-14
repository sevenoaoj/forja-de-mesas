import {colors as characterColors, characterColorHex, characterColorNames} from '../model.mjs';
import {tokenIcons, tokenIconSvg} from '../token-icons.mjs';
import {ambientPresets} from '../table-model.mjs';

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const RPG_NAMES = {
  merchant: {
    first: ['Bram','Gilda','Téo','Mirela','Barnabé','Soraya','Aldir','Marlena','Bento','Oriana','Gaspar','Lúcia'],
    last: ['Pão-Quente','da Estalagem','Cobre-Fino','do Barril','da Encruzilhada','Pedra-Boa','Velho-Porto','Mão-Aberta']
  },
  guard: {
    first: ['Cássio','Valéria','Rodrigo','Helena','Garrick','Tânia','Severo','Bruna','Dário','Íris','Caio','Marta'],
    last: ['Lança-Firme','da Muralha','Ferro-Frio','Escudo-Cinza','da Vigília','do Portão','Aço-Curto','Passo-Forte']
  },
  ally: {
    first: ['Lírio','Kael','Nádia','Renan','Sílvia','Corvo','Taís','Orfeu','Vesper','Elara','Breno','Yara'],
    last: ['das Sombras','Olho-Vivo','Sussurro','do Beco','Pena-Rápida','da Guilda','Fio-de-Prata','Passo-Leve']
  },
  villain: {
    first: ['Malakor','Morwen','Draven','Serafina','Vaelor','Ignácio','Carmilla','Vorath','Lucrécia','Mordecai','Nyx','Cassian'],
    last: ['o Impiedoso','Sangue-Frio','da Coroa Quebrada','Mão-de-Cinza','da Névoa','Véu-Rubro','Sem-Rosto','do Abismo']
  },
  monster: {
    first: ['Gorgul','Sombra-Lama','Presa-Cega','Rasga-Ossos','Uivo-Pálido','Fera do Poço','Espectro Cinzento','Aranha de Bruma','Cão das Cinzas','Golem Rachado','Tocaia Escura','Verme de Pedra'],
    last: []
  }
};

export function generateRpgNpcName(archetype = 'generic') {
  const keys = Object.keys(RPG_NAMES);
  const bucket = RPG_NAMES[archetype] || RPG_NAMES[keys[Math.floor(Math.random() * keys.length)]];
  const first = bucket.first[Math.floor(Math.random() * bucket.first.length)];
  if (!bucket.last.length) return first;
  const last = bucket.last[Math.floor(Math.random() * bucket.last.length)];
  return `${first} ${last}`;
}

export const NPC_ARCHETYPES = Object.freeze({
  merchant: {label:'🍺 Mercador / Taverneiro', concept:'Taverneiro', color:'amber', icon:'bag', hp:10, defense:'10', roll1Name:'Persuasão', roll1Formula:'1d20+3', roll2Name:'', roll2Formula:'', voice:'Fala rápido enquanto observa cada cliente.'},
  guard:    {label:'⚔️ Guarda / Soldado', concept:'Guarda da cidade', color:'blue', icon:'shield', hp:18, defense:'14', roll1Name:'Ataque', roll1Formula:'1d20+4', roll2Name:'Dano', roll2Formula:'1d8+2', voice:'Postura rígida, tom seco e desconfiado.'},
  ally:     {label:'🕵️ Informante / Aliado', concept:'Informante local', color:'jade', icon:'eye', hp:12, defense:'12', roll1Name:'Furtividade', roll1Formula:'1d20+5', roll2Name:'Percepção', roll2Formula:'1d20+4', voice:'Sussurra olhando por cima do ombro.'},
  villain:  {label:'👑 Vilão / Chefe', concept:'Líder antagonista', color:'red', icon:'crown', hp:65, defense:'16', roll1Name:'Golpe cruel', roll1Formula:'1d20+7', roll2Name:'Dano', roll2Formula:'2d8+4', voice:'Calmo, pausado e calculista.'},
  monster:  {label:'🐉 Criatura / Monstro', concept:'Fera perigosa', color:'emerald', icon:'skull', hp:32, defense:'13', roll1Name:'Garras', roll1Formula:'1d20+5', roll2Name:'Dano', roll2Formula:'2d6+3', voice:'Rosnado grave e movimentos imprevisíveis.'},
  blank:    {label:'✦ Em branco', concept:'', color:'violet', icon:'auto', hp:12, defense:'', roll1Name:'', roll1Formula:'', roll2Name:'', roll2Formula:'', voice:''}
});

const CROWD_CARDS = [
  ['stroll', '🚶', 'Cidadãos passeando', 'Caminham livremente em uma área desenhada no mapa.'],
  ['guard', '⚔️', 'Guarda em ronda', 'Segue uma rota de ida e volta com pausas nas paradas.'],
  ['idle', '💬', 'Estacionário vivo', 'Fica no ponto escolhido com giros naturais e atividade.'],
  ['passerby', '🚪', 'Transeuntes', 'Entram na cena, atravessam o caminho e voltam depois.'],
  ['play', '🎈', 'Crianças brincando', 'Movimento ágil e alegre dentro de uma área segura.']
];

export function renderNpcStudio({templates = [], draft = {}, hasScene = false} = {}) {
  const arch = draft.archetype || 'guard';
  const preset = NPC_ARCHETYPES[arch] || NPC_ARCHETYPES.blank;
  const name = draft.name ?? '';
  const concept = draft.concept ?? preset.concept;
  const color = draft.color || preset.color || 'violet';
  const iconKey = draft.icon || preset.icon || 'auto';
  const mode = draft.mode || 'quick';
  const hidden = draft.hidden !== undefined ? Boolean(draft.hidden) : true;
  const placeOnMap = draft.placeOnMap !== undefined ? Boolean(draft.placeOnMap) : hasScene;
  const tokenSize = Number(draft.tokenSize) || 1;
  const quickIcons = ['auto', 'sword', 'shield', 'crown', 'skull', 'eye', 'bag', 'hood', 'star'].filter(k => k === 'auto' || tokenIcons[k]);
  const iconButtons = quickIcons.map(k => {
    const label = k === 'auto' ? 'Inicial do nome' : (tokenIcons[k]?.label || k);
    const glyph = k === 'auto' ? '<span style="font-weight:700">A</span>' : tokenIconSvg(k);
    return `<button type="button" class="token-icon-choice${k === iconKey ? ' is-selected' : ''}" data-npc-icon="${esc(k)}" title="${esc(label)}" aria-label="${esc(label)}" aria-pressed="${k === iconKey}">${glyph}</button>`;
  }).join('');
  const swatches = characterColors.map(c =>
    `<button type="button" class="token-swatch${c === color ? ' is-selected' : ''}" data-npc-color="${esc(c)}" title="${esc(characterColorNames[c] || c)}" aria-label="${esc(characterColorNames[c] || c)}" aria-pressed="${c === color}" style="background:${characterColorHex(c)}"></button>`
  ).join('');
  const templateOptions = templates.length
    ? `<label>Modelo da ficha <select name="templateId"><option value="">Padrão da campanha</option>${templates.map(t => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('')}</select></label>`
    : '';
  const prepHidden = draft.prepSession
    ? `<input type="hidden" name="prepSession" value="${esc(draft.prepSession)}"><input type="hidden" name="prepNote" value="${esc(draft.prepNote || '')}">`
    : '';

  return `<div class="studio-modal-layout npc-studio-layout" data-npc-studio>
    ${prepHidden}
    <input type="hidden" name="archetype" value="${esc(arch)}" data-npc-arch-input>
    <input type="hidden" name="color" value="${esc(color)}" data-npc-color-input>
    <input type="hidden" name="icon" value="${esc(iconKey)}" data-npc-icon-input>
    <input type="hidden" name="npcMode" value="${esc(mode)}" data-npc-mode-input>

    <aside class="studio-preview-col npc-preview-col">
      <div class="studio-preview-stage npc-preview-stage">
        <div class="npc-preview-token" data-npc-preview-token style="--preview-color:${characterColorHex(color)}">
          <span class="npc-preview-glyph" data-npc-preview-glyph>${iconKey !== 'auto' && tokenIcons[iconKey] ? tokenIconSvg(iconKey) : esc((name || 'N')[0].toUpperCase())}</span>
        </div>
        <div class="npc-preview-card">
          <strong data-npc-preview-name>${esc(name || 'Novo NPC')}</strong>
          <small class="muted" data-npc-preview-concept>${esc(concept || 'Personagem do mestre')}</small>
          <div class="npc-preview-badges">
            <span class="badge" data-npc-preview-vis>${hidden ? '👁‍🗨 Oculto dos jogadores' : '👁 Visível na campanha'}</span>
            <span class="badge" data-npc-preview-hp>❤ ${preset.hp}/${preset.hp}</span>
          </div>
          <p class="npc-preview-voice" data-npc-preview-voice>${esc(preset.voice || 'Sem nota de interpretação ainda.')}</p>
        </div>
      </div>
      <p class="muted" style="font-size:12px;margin:0">NPCs nunca fornecem visão ao grupo de jogadores e suas notas de interpretação ficam 100% privadas para o mestre.</p>
    </aside>

    <div class="studio-controls-col">
      <section class="studio-section">
        <span class="studio-section-label">1. Arquétipo rápido</span>
        <div class="npc-arch-chips" role="group" aria-label="Arquétipos de NPC">
          ${Object.entries(NPC_ARCHETYPES).map(([key, item]) =>
            `<button type="button" class="btn small${key === arch ? ' primary' : ' ghost'}" data-npc-arch="${key}" aria-pressed="${key === arch}">${item.label}</button>`
          ).join('')}
        </div>
      </section>

      <section class="studio-section">
        <span class="studio-section-label">2. Identidade</span>
        <div class="npc-name-row">
          <label>Nome
            <input type="text" name="name" value="${esc(name)}" required maxlength="80" placeholder="Ex.: Cássio da Muralha" data-npc-name>
          </label>
          <button type="button" class="btn small ghost npc-random-btn" data-npc-random-name title="Gerar nome temático de RPG">🎲 Sugerir nome</button>
        </div>
        <div class="form-grid">
          <label>Papel ou conceito
            <input type="text" name="concept" value="${esc(concept)}" maxlength="80" placeholder="Ex.: Guarda, Taverneiro, Chefe" data-npc-concept>
          </label>
          <label class="check" style="align-self:end;padding-bottom:8px">
            <input type="checkbox" name="hidden" ${hidden ? 'checked' : ''} data-npc-hidden> Oculto dos jogadores
          </label>
        </div>
        <div class="npc-appearance-row">
          <div>
            <small class="muted">Cor</small>
            <div class="token-swatches">${swatches}</div>
          </div>
          <div>
            <small class="muted">Ícone no token</small>
            <div class="token-icon-grid is-compact">${iconButtons}</div>
          </div>
        </div>
      </section>

      <section class="studio-section">
        <span class="studio-section-label">3. Tipo de ficha</span>
        <div class="vtt-chip-group" role="group" aria-label="Profundidade da ficha">
          <button type="button" class="btn small${mode === 'quick' ? ' primary' : ' ghost'}" data-npc-mode="quick" aria-pressed="${mode === 'quick'}">⚡ NPC Rápido (Combate / Improviso)</button>
          <button type="button" class="btn small${mode === 'full' ? ' primary' : ' ghost'}" data-npc-mode="full" aria-pressed="${mode === 'full'}">📜 Ficha Completa da Campanha</button>
        </div>
        <div class="npc-quick-fields" data-npc-quick-box ${mode === 'quick' ? '' : 'hidden'}>
          <div class="form-grid">
            <label>Vida (PV máx.) <input type="number" name="hp" min="1" max="9999" value="${preset.hp}" data-npc-hp></label>
            <label>Defesa / CA (opcional) <input type="text" name="defense" maxlength="12" value="${esc(preset.defense)}" placeholder="Ex.: 14"></label>
          </div>
          <div class="form-grid">
            <label>Rolagem rápida 1 <input type="text" name="roll1Name" maxlength="60" value="${esc(preset.roll1Name)}" placeholder="Ex.: Ataque"></label>
            <label>Fórmula 1 <input type="text" name="roll1Formula" maxlength="80" value="${esc(preset.roll1Formula)}" placeholder="Ex.: 1d20+4"></label>
          </div>
          <div class="form-grid">
            <label>Rolagem rápida 2 (opcional) <input type="text" name="roll2Name" maxlength="60" value="${esc(preset.roll2Name)}" placeholder="Ex.: Dano"></label>
            <label>Fórmula 2 <input type="text" name="roll2Formula" maxlength="80" value="${esc(preset.roll2Formula)}" placeholder="Ex.: 1d8+2"></label>
          </div>
        </div>
        <div class="npc-full-fields" data-npc-full-box ${mode === 'full' ? '' : 'hidden'}>
          ${templateOptions || '<p class="muted" style="margin:6px 0 0;font-size:12px">Cria uma ficha completa de NPC usando o modelo padrão da campanha. Você poderá editar todos os atributos depois.</p>'}
        </div>
      </section>

      <details class="npc-notes-disclosure">
        <summary>🎭 Colinha de interpretação (privada · opcional)</summary>
        <div class="npc-notes-fields">
          <label>Voz / Trejeito <input type="text" name="voice" maxlength="160" value="${esc(preset.voice)}" placeholder="Ex.: Fala baixo, coça a barba quando mente" data-npc-voice></label>
          <label>Objetivo atual <input type="text" name="goal" maxlength="240" placeholder="O que este NPC quer agora?"></label>
          <label>Segredo (só mestre) <textarea name="secret" rows="2" maxlength="400" placeholder="Informação oculta que os jogadores podem descobrir…"></textarea></label>
        </div>
      </details>

      ${hasScene ? `<section class="studio-section npc-map-section">
        <div class="form-grid" style="align-items:center">
          <label class="check"><input type="checkbox" name="placeOnMap" ${placeOnMap ? 'checked' : ''} data-npc-place> 📍 Já colocar token na cena atual</label>
          <label data-npc-size-wrap ${placeOnMap ? '' : 'hidden'}>Tamanho <select name="tokenSize">
            <option value="1" ${tokenSize === 1 ? 'selected' : ''}>Normal (1×1)</option>
            <option value="2" ${tokenSize === 2 ? 'selected' : ''}>Grande (2×2)</option>
            <option value="3" ${tokenSize === 3 ? 'selected' : ''}>Enorme (3×3)</option>
          </select></label>
        </div>
      </section>` : ''}

      <div class="actions" style="justify-content:flex-end;margin-top:8px">
        <button type="submit" class="btn primary">Criar NPC</button>
      </div>
    </div>
  </div>`;
}

export function bindNpcStudio(root) {
  const studio = root?.querySelector('[data-npc-studio]');
  if (!studio) return;
  const q = sel => studio.querySelector(sel);

  function syncPreview() {
    const name = q('[data-npc-name]')?.value.trim() || 'Novo NPC';
    const concept = q('[data-npc-concept]')?.value.trim() || 'Personagem do mestre';
    const color = q('[data-npc-color-input]')?.value || 'violet';
    const icon = q('[data-npc-icon-input]')?.value || 'auto';
    const hidden = Boolean(q('[data-npc-hidden]')?.checked);
    const mode = q('[data-npc-mode-input]')?.value || 'quick';
    const hp = Math.max(1, Number(q('[data-npc-hp]')?.value) || 12);
    const voice = q('[data-npc-voice]')?.value.trim() || 'Sem nota de interpretação ainda.';
    const tok = q('[data-npc-preview-token]');
    if (tok) tok.style.setProperty('--preview-color', characterColorHex(color));
    const glyph = q('[data-npc-preview-glyph]');
    if (glyph) glyph.innerHTML = icon !== 'auto' && tokenIcons[icon] ? tokenIconSvg(icon) : esc(name[0].toUpperCase());
    const nameEl = q('[data-npc-preview-name]'); if (nameEl) nameEl.textContent = name;
    const conceptEl = q('[data-npc-preview-concept]'); if (conceptEl) conceptEl.textContent = concept;
    const visEl = q('[data-npc-preview-vis]'); if (visEl) visEl.textContent = hidden ? '👁‍🗨 Oculto dos jogadores' : '👁 Visível na campanha';
    const hpEl = q('[data-npc-preview-hp]'); if (hpEl) { hpEl.hidden = mode !== 'quick'; hpEl.textContent = `❤ ${hp}/${hp}`; }
    const voiceEl = q('[data-npc-preview-voice]'); if (voiceEl) voiceEl.textContent = voice;
  }

  studio.addEventListener('click', event => {
    const archBtn = event.target.closest('[data-npc-arch]');
    if (archBtn) {
      const key = archBtn.dataset.npcArch;
      const preset = NPC_ARCHETYPES[key];
      if (!preset) return;
      q('[data-npc-arch-input]').value = key;
      for (const b of studio.querySelectorAll('[data-npc-arch]')) {
        const active = b.dataset.npcArch === key;
        b.classList.toggle('primary', active);
        b.classList.toggle('ghost', !active);
        b.setAttribute('aria-pressed', String(active));
      }
      if (q('[data-npc-concept]')) q('[data-npc-concept]').value = preset.concept;
      if (q('[data-npc-color-input]')) q('[data-npc-color-input]').value = preset.color;
      if (q('[data-npc-icon-input]')) q('[data-npc-icon-input]').value = preset.icon;
      if (q('[data-npc-hp]')) q('[data-npc-hp]').value = String(preset.hp);
      const setVal = (name, val) => { const el = studio.querySelector(`[name="${name}"]`); if (el) el.value = val; };
      setVal('defense', preset.defense);
      setVal('roll1Name', preset.roll1Name);
      setVal('roll1Formula', preset.roll1Formula);
      setVal('roll2Name', preset.roll2Name);
      setVal('roll2Formula', preset.roll2Formula);
      setVal('voice', preset.voice);
      for (const b of studio.querySelectorAll('[data-npc-color]')) {
        const active = b.dataset.npcColor === preset.color;
        b.classList.toggle('is-selected', active);
        b.setAttribute('aria-pressed', String(active));
      }
      for (const b of studio.querySelectorAll('[data-npc-icon]')) {
        const active = b.dataset.npcIcon === preset.icon;
        b.classList.toggle('is-selected', active);
        b.setAttribute('aria-pressed', String(active));
      }
      syncPreview();
      return;
    }

    if (event.target.closest('[data-npc-random-name]')) {
      const arch = q('[data-npc-arch-input]')?.value || 'generic';
      const input = q('[data-npc-name]');
      if (input) {
        input.value = generateRpgNpcName(arch === 'blank' ? 'generic' : arch);
        input.focus();
      }
      syncPreview();
      return;
    }

    const colorBtn = event.target.closest('[data-npc-color]');
    if (colorBtn) {
      const c = colorBtn.dataset.npcColor;
      q('[data-npc-color-input]').value = c;
      for (const b of studio.querySelectorAll('[data-npc-color]')) {
        const active = b.dataset.npcColor === c;
        b.classList.toggle('is-selected', active);
        b.setAttribute('aria-pressed', String(active));
      }
      syncPreview();
      return;
    }

    const iconBtn = event.target.closest('[data-npc-icon]');
    if (iconBtn) {
      const k = iconBtn.dataset.npcIcon;
      q('[data-npc-icon-input]').value = k;
      for (const b of studio.querySelectorAll('[data-npc-icon]')) {
        const active = b.dataset.npcIcon === k;
        b.classList.toggle('is-selected', active);
        b.setAttribute('aria-pressed', String(active));
      }
      syncPreview();
      return;
    }

    const modeBtn = event.target.closest('[data-npc-mode]');
    if (modeBtn) {
      const m = modeBtn.dataset.npcMode === 'full' ? 'full' : 'quick';
      q('[data-npc-mode-input]').value = m;
      for (const b of studio.querySelectorAll('[data-npc-mode]')) {
        const active = b.dataset.npcMode === m;
        b.classList.toggle('primary', active);
        b.classList.toggle('ghost', !active);
        b.setAttribute('aria-pressed', String(active));
      }
      if (q('[data-npc-quick-box]')) q('[data-npc-quick-box]').hidden = m !== 'quick';
      if (q('[data-npc-full-box]')) q('[data-npc-full-box]').hidden = m !== 'full';
      syncPreview();
    }
  });

  studio.addEventListener('input', syncPreview);
  studio.addEventListener('change', event => {
    if (event.target.matches('[data-npc-place]') && q('[data-npc-size-wrap]')) {
      q('[data-npc-size-wrap]').hidden = !event.target.checked;
    }
    syncPreview();
  });
}

export function renderCrowdStudio() {
  const defaultKey = 'stroll';
  const preset = ambientPresets[defaultKey];
  return `<div class="crowd-studio" data-crowd-studio>
    <input type="hidden" name="preset" value="${defaultKey}" data-crowd-preset-input>
    <p class="muted" style="margin:0 0 10px">Escolha um comportamento pronto para dar vida à cena. Ao confirmar, basta desenhar a área ou rota diretamente no mapa.</p>
    <div class="crowd-preset-grid" role="group" aria-label="Perfis de figurantes">
      ${CROWD_CARDS.map(([key, emoji, title, desc]) =>
        `<button type="button" class="crowd-preset-card${key === defaultKey ? ' is-selected' : ''}" data-crowd-preset="${key}" aria-pressed="${key === defaultKey}">
          <span class="crowd-preset-emoji">${emoji}</span>
          <strong>${title}</strong>
          <small>${desc}</small>
        </button>`
      ).join('')}
    </div>
    <div class="form-grid" style="margin-top:12px">
      <label>Nome do grupo / figurante
        <input type="text" name="name" value="Cidadão" required maxlength="60" data-crowd-name>
      </label>
      <label>Quantidade
        <select name="count">
          <option value="1">1 figurante</option>
          <option value="2">2 figurantes</option>
          <option value="3" selected>3 figurantes</option>
          <option value="4">4 figurantes</option>
          <option value="5">5 figurantes</option>
          <option value="6">6 figurantes</option>
        </select>
      </label>
    </div>
    <div class="form-grid">
      <label>Atividade (balão opcional)
        <input type="text" name="activity" value="${esc(preset.activity || '')}" maxlength="32" placeholder="Ex.: Passeando, Em ronda, Conversando" data-crowd-activity>
      </label>
      <label>Cor dos tokens
        <select name="color">
          ${characterColors.map(c => `<option value="${esc(c)}" ${c === 'slate' ? 'selected' : ''}>${esc(characterColorNames[c] || c)}</option>`).join('')}
        </select>
      </label>
    </div>
    <div class="actions" style="justify-content:flex-end;margin-top:10px">
      <button type="submit" class="btn primary">Criar e desenhar no mapa →</button>
    </div>
  </div>`;
}

export function bindCrowdStudio(root) {
  const studio = root?.querySelector('[data-crowd-studio]');
  if (!studio) return;
  const defaults = {
    stroll: {name: 'Cidadão', count: '3'},
    guard: {name: 'Guarda', count: '1'},
    idle: {name: 'Morador', count: '1'},
    passerby: {name: 'Transeunte', count: '2'},
    play: {name: 'Criança', count: '3'}
  };
  studio.addEventListener('click', event => {
    const card = event.target.closest('[data-crowd-preset]');
    if (!card) return;
    const key = card.dataset.crowdPreset;
    const preset = ambientPresets[key];
    if (!preset) return;
    studio.querySelector('[data-crowd-preset-input]').value = key;
    for (const c of studio.querySelectorAll('[data-crowd-preset]')) {
      const active = c.dataset.crowdPreset === key;
      c.classList.toggle('is-selected', active);
      c.setAttribute('aria-pressed', String(active));
    }
    const nameEl = studio.querySelector('[data-crowd-name]');
    const actEl = studio.querySelector('[data-crowd-activity]');
    const countEl = studio.querySelector('[name="count"]');
    if (nameEl && defaults[key]) nameEl.value = defaults[key].name;
    if (actEl) actEl.value = preset.activity || '';
    if (countEl && defaults[key]) countEl.value = defaults[key].count;
  });
}
