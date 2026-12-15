import {colors as characterColors, characterColorHex, characterColorNames} from '../model.mjs';
import {tokenIcons, tokenIconSvg} from '../token-icons.mjs';
import {ambientPresets} from '../table-model.mjs';

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const WORLD_NAMES = [
  // Lusófonos & Ibéricos
  'Aldir','Amara','Bento','Bruna','Caio','Clarice','Dário','Elisa','Estêvão','Flávia','Gaspar','Helena','Inês','Íris','Joaquim','Lúcia','Mateus','Mirela','Nuno','Oriana','Rafael','Raquel','Renan','Rodrigo','Sílvia','Soraya','Taís','Téo','Tiago','Valéria','Yara','Alba','Diego','Lucía','Paloma','Sandro',
  // Japoneses (romanizados)
  'Akira','Aoi','Daichi','Emi','Haru','Haruka','Hikari','Hiro','Kaede','Kaito','Kenji','Kira','Koji','Maki','Mei','Minato','Naoki','Ren','Riku','Sakura','Sora','Takumi','Taro','Yuki','Yumi','Yuto',
  // Nórdicos & Germânicos
  'Alaric','Astrid','Bjorn','Bram','Dietrich','Eirik','Freya','Frida','Gunnar','Hanna','Henrik','Ingrid','Ivar','Klara','Leif','Lukas','Maren','Oskar','Runa','Sigrid','Soren','Torsten','Ulrik','Viggo',
  // Árabes, Persas & Mediterrâneos
  'Adil','Amina','Cyrus','Darius','Farah','Farid','Hakim','Iman','Jamil','Karim','Layla','Malik','Nadia','Nadir','Omar','Parisa','Rami','Samira','Tariq','Yasmin','Zaid','Zara',
  // Eslavos & Leste Europeu
  'Aleksei','Anya','Boris','Danilo','Darya','Dimitri','Ilya','Ivana','Katya','Kosta','Luka','Maksim','Milena','Miroslav','Nadezhda','Nikolai','Oksana','Pavel','Sasha','Tanya','Vadim','Viktor','Yelena','Zoran',
  // Celtas, Franceses & Italianos
  'Aidan','Benoit','Brigid','Callum','Camille','Celine','Ciaran','Dante','Eamon','Enzo','Etienne','Fiona','Gael','Giulia','Livia','Lorenzo','Maeve','Margaux','Matteo','Niamh','Orla','Ronan','Sienna','Theo',
  // Gregos & Latinos
  'Ariadne','Cassian','Cássio','Chloe','Damon','Eleni','Evander','Ianthe','Julian','Livia','Lucian','Lyra','Marcus','Nikos','Octavia','Orfeu','Phaedra','Selene','Thales','Valerius',
  // Africanos (romanizados)
  'Abebe','Abena','Ade','Amadi','Amani','Ayana','Chidi','Dakarai','Eshe','Idris','Imani','Jabari','Kofi','Kwame','Makena','Nia','Nuru','Sadiq','Tarik','Zola','Zuri',
  // Chineses & Coreanos (romanizados)
  'Bao','Chen','Dae','Eun','Feng','Hana','Hao','Jae','Ji','Jin','Jun','Lan','Lei','Lin','Min','Ming','Qian','Seo','Shan','Shu','Soo','Tae','Wei','Xiao','Yan','Yoon','Zhen',
  // Fantasia / Atemporais
  'Aelindra','Caelum','Corvus','Draven','Elara','Elowen','Garrick','Kael','Kaelen','Lírio','Malakor','Morwen','Nyx','Rowan','Serafina','Sylas','Vaelor','Vesper','Vorath'
];

const WORLD_SURNAMES = [
  'Almeida','Andrade','Ashford','Barbosa','Bauer','Bellini','Berg','Castillo','Costa','Cross','Duarte','Ferreira','Fontes','Gomes','Hansen','Ito','Keller','Kovacs','Laurent','Lima','Mendes','Moreau','Mori','Navarro','Nogueira','Novak','Oliveira','Pereira','Ribeiro','Rossi','Saito','Santos','Sato','Silva','Sorensen','Takahashi','Tavares','Vale','Vargas','Vesper','Vidal','Volkov','Weber','Zhang'
];

let nameDeck = [];
function nextUniqueName() {
  if (!nameDeck.length) {
    nameDeck = [...WORLD_NAMES];
    for (let i = nameDeck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [nameDeck[i], nameDeck[j]] = [nameDeck[j], nameDeck[i]];
    }
  }
  return nameDeck.pop();
}

export function generateRpgNpcName(options = {}) {
  const withSurname = typeof options === 'object' && options?.withSurname === true;
  const first = nextUniqueName();
  if (!withSurname) return first;
  const last = WORLD_SURNAMES[Math.floor(Math.random() * WORLD_SURNAMES.length)];
  return `${first} ${last}`;
}

export const NPC_ARCHETYPES = Object.freeze({
  merchant: {label:'🍺 Mercador / Taverneiro', concept:'Taverneiro', color:'amber', icon:'bag', hp:10, defense:'10', roll1Name:'Persuasão', roll1Formula:'1d20+3', roll2Name:'', roll2Formula:'', voice:'Fala rápido enquanto observa cada cliente.'},
  guard:    {label:'⚔️ Guarda / Soldado', concept:'Guarda da cidade', color:'blue', icon:'shield', hp:18, defense:'14', roll1Name:'Ataque', roll1Formula:'1d20+4', roll2Name:'Dano', roll2Formula:'1d8+2', voice:'Postura rígida, tom seco e desconfiado.'},
  ally:     {label:'🕵️ Informante / Aliado', concept:'Informante local', color:'jade', icon:'eye', hp:12, defense:'12', roll1Name:'Furtividade', roll1Formula:'1d20+5', roll2Name:'Percepção', roll2Formula:'1d20+4', voice:'Sussurra olhando por cima do ombro.'},
  villain:  {label:'👑 Vilão / Chefe', concept:'Líder antagonista', color:'red', icon:'crown', hp:65, defense:'16', roll1Name:'Golpe cruel', roll1Formula:'1d20+7', roll2Name:'Dano', roll2Formula:'2d8+4', voice:'Calmo, pausado e calculista.'},
  monster:  {label:'🐉 Criatura / Monstro', concept:'Fera perigosa', color:'emerald', icon:'skull', hp:32, defense:'13', roll1Name:'Garras', roll1Formula:'1d20+5', roll2Name:'Dano', roll2Formula:'2d6+3', voice:'Rosnado grave e movimentos imprevisíveis.'},
  blank:    {label:'✦ Em branco', concept:'', color:'violet', icon:'auto', hp:'', defense:'', roll1Name:'', roll1Formula:'', roll2Name:'', roll2Formula:'', voice:''}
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
  const countChips = [1, 3, 6, 10, 15, 20];
  return `<div class="crowd-studio" data-crowd-studio>
    <input type="hidden" name="preset" value="${defaultKey}" data-crowd-preset-input>
    <p class="muted" style="margin:0 0 10px">Escolha um comportamento pronto para dar vida à cena. Ao confirmar, basta marcar os pontos ou desenhar a área diretamente no mapa.</p>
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
      <label>Quantidade (1 a 24)
        <input type="number" name="count" value="3" min="1" max="24" step="1" required data-crowd-count>
        <div class="crowd-count-chips" role="group" aria-label="Quantidades rápidas">
          ${countChips.map(n => `<button type="button" class="btn small${n === 3 ? ' primary' : ' ghost'}" data-crowd-count-chip="${n}" aria-pressed="${n === 3}">${n}</button>`).join('')}
        </div>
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
    <div class="crowd-images-box">
      <div class="crowd-images-head">
        <label class="btn small crowd-images-pick">
          🖼 Escolher imagens (até 12)
          <input type="file" name="crowdPortraits" accept="image/png,image/jpeg,image/webp,image/gif" multiple hidden data-crowd-files>
        </label>
        <small class="muted" data-crowd-files-status>Opcional · distribuídas automaticamente entre os figurantes.</small>
      </div>
      <div class="crowd-thumb-strip" data-crowd-thumbs hidden></div>
    </div>
    <div class="actions" style="justify-content:flex-end;margin-top:12px">
      <button type="submit" class="btn primary">Criar e marcar no mapa →</button>
    </div>
  </div>`;
}

export function bindCrowdStudio(root) {
  const studio = root?.querySelector('[data-crowd-studio]');
  if (!studio) return;
  const form = studio.closest('form');
  const defaults = {
    stroll: {name: 'Cidadão', count: 3},
    guard: {name: 'Guarda', count: 1},
    idle: {name: 'Morador', count: 1},
    passerby: {name: 'Transeunte', count: 2},
    play: {name: 'Criança', count: 3}
  };
  let files = [];
  let thumbUrls = [];
  if (form) form._crowdFiles = files;

  const syncCountChips = value => {
    const num = Math.max(1, Math.min(24, Math.trunc(Number(value)) || 1));
    for (const chip of studio.querySelectorAll('[data-crowd-count-chip]')) {
      const active = Number(chip.dataset.crowdCountChip) === num;
      chip.classList.toggle('primary', active);
      chip.classList.toggle('ghost', !active);
      chip.setAttribute('aria-pressed', String(active));
    }
  };

  const renderThumbs = () => {
    for (const url of thumbUrls) { try { URL.revokeObjectURL(url); } catch {} }
    thumbUrls = [];
    const strip = studio.querySelector('[data-crowd-thumbs]');
    const status = studio.querySelector('[data-crowd-files-status]');
    if (form) form._crowdFiles = files;
    if (!strip) return;
    if (!files.length) {
      strip.hidden = true;
      strip.innerHTML = '';
      if (status) status.textContent = 'Opcional · distribuídas automaticamente entre os figurantes.';
      return;
    }
    strip.hidden = false;
    if (status) status.textContent = `${files.length} imagem(ns) pronta(s) · distribuídas entre o grupo.`;
    strip.innerHTML = files.map((file, idx) => {
      const url = typeof URL !== 'undefined' && URL.createObjectURL ? URL.createObjectURL(file) : '';
      if (url) thumbUrls.push(url);
      return `<div class="crowd-thumb" title="${esc(file.name)}">
        ${url ? `<img src="${url}" alt="${esc(file.name)}">` : ''}
        <button type="button" class="crowd-thumb-remove" data-crowd-remove="${idx}" aria-label="Remover imagem">×</button>
      </div>`;
    }).join('');
  };

  studio.addEventListener('click', event => {
    const removeBtn = event.target.closest('[data-crowd-remove]');
    if (removeBtn) {
      const idx = Number(removeBtn.dataset.crowdRemove);
      if (Number.isInteger(idx) && idx >= 0 && idx < files.length) {
        files = files.filter((_, i) => i !== idx);
        renderThumbs();
      }
      return;
    }

    const chip = event.target.closest('[data-crowd-count-chip]');
    if (chip) {
      const countEl = studio.querySelector('[data-crowd-count]');
      if (countEl) countEl.value = chip.dataset.crowdCountChip;
      syncCountChips(chip.dataset.crowdCountChip);
      return;
    }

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
    const countEl = studio.querySelector('[data-crowd-count]');
    if (nameEl && defaults[key]) nameEl.value = defaults[key].name;
    if (actEl) actEl.value = preset.activity || '';
    if (countEl && defaults[key]) {
      countEl.value = String(defaults[key].count);
      syncCountChips(defaults[key].count);
    }
  });

  studio.addEventListener('input', event => {
    if (event.target.matches('[data-crowd-count]')) {
      syncCountChips(event.target.value);
    }
  });

  studio.addEventListener('change', event => {
    if (event.target.matches('[data-crowd-files]')) {
      const picked = [...(event.target.files || [])];
      if (picked.length) {
        files = [...files, ...picked].slice(0, 12);
        renderThumbs();
      }
      event.target.value = '';
    }
  });
}
