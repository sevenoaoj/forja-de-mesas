import test from 'node:test';
import assert from 'node:assert/strict';
import {api} from '../api.mjs';

async function room() {
  const rows = new Map();
  const store = {
    async create(row) { rows.set(row.id, structuredClone(row)); },
    async get(id) { return structuredClone(rows.get(id)); },
    async save(row) {
      if (rows.get(row.id).rev !== row.rev) return false;
      rows.set(row.id, structuredClone({...row, rev: row.rev + 1}));
      return true;
    }
  };
  const call = (path, method, key, body) => api(
    new Request('http://app/api/campaigns' + path, {
      method,
      headers: key ? {Authorization: 'Bearer ' + key} : {},
      body: body === undefined ? undefined : JSON.stringify(body)
    }),
    store
  );
  const created = await (await call('', 'POST', null, {name: 'Mesa Espectadores', example: true})).json();
  const base = '/' + created.id;
  const action = (name, data, key = created.key) => call(base + '/action', 'POST', key, {action: name, data});
  const view = async (key = created.key) => (await call(base, 'GET', key)).json();
  return {rows, store, created, base, call, action, view};
}

async function ok(response) {
  assert.equal(response.status, 200, await response.clone().text());
  return response.json();
}

test('espectador entra por link dedicado sem criar ficha, envia chat público e nunca vê segredos ou sussurros', async () => {
  const r = await room();
  const playerKey = 'a'.repeat(64), specKey = 'c'.repeat(64);
  await ok(await r.call(r.base + '/join', 'POST', r.created.invite, {key: playerKey}));
  await ok(await r.action('characterClaim', {id: 'lyra'}, playerKey));

  // Ativar convite de espectador (somente mestre)
  assert.equal((await r.action('spectatorInvite', {enabled: true}, playerKey)).status, 403);
  const withInvite = await ok(await r.action('spectatorInvite', {enabled: true}));
  const specInvite = withInvite.state.spectatorInvite;
  assert.ok(specInvite && specInvite.length >= 20);

  // Jogador não vê spectatorInvite nem lista de espectadores
  const playerView = await r.view(playerKey);
  assert.equal(playerView.state.spectatorInvite, undefined);
  assert.equal(playerView.state.spectators, undefined);

  // Espectador entra pelo link dedicado
  const joined = await ok(await r.call(r.base + '/join', 'POST', specInvite, {key: specKey, name: 'Ana'}));
  assert.equal(joined.role, 'spectator');
  assert.equal(joined.needsCharacter, false);
  assert.equal(joined.characterId, null);
  assert.equal(joined.state.spectatorInvite, undefined);
  assert.equal(joined.state.spectators, undefined);

  // Espectador sem NPC não pode reivindicar ficha, mover token ou enviar sussurro/IC
  assert.equal((await r.action('characterClaim', {id: 'dorian'}, specKey)).status, 403);
  assert.equal((await r.action('tokenMove', {id: 'lyra', x: 2, y: 2}, specKey)).status, 403);
  assert.equal((await r.action('chatSend', {text: 'oi secreto', channel: 'whisper', targetId: 'gm'}, specKey)).status, 403);
  assert.equal((await r.action('chatSend', {text: 'fala IC', channel: 'ic'}, specKey)).status, 403);

  // Espectador pode definir apelido e enviar mensagem no chat público
  await ok(await r.action('spectatorName', {name: 'Ana Plateia'}, specKey));
  await ok(await r.action('chatSend', {text: 'Que cena incrível!', channel: 'public'}, specKey));

  // Mestre envia sussurro para Lyra — espectador nunca vê
  await ok(await r.action('chatSend', {text: 'Segredo só da Lyra', channel: 'whisper', targetId: 'lyra'}));
  const specView = await r.view(specKey);
  assert.equal(specView.state.messages.some(m => m.text === 'Que cena incrível!' && m.actor === 'Ana Plateia'), true);
  assert.equal(specView.state.messages.some(m => m.text === 'Segredo só da Lyra'), false);
});

test('mestre atribui e remove NPC para espectador, controla visão e pode revogar acesso', async () => {
  const r = await room();
  const specKey = 'd'.repeat(64);
  const withInvite = await ok(await r.action('spectatorInvite', {enabled: true}));
  await ok(await r.call(r.base + '/join', 'POST', withInvite.state.spectatorInvite, {key: specKey, name: 'Lucas'}));

  // Cria NPC com nota privada e coloca token na cena
  const npcRes = await ok(await r.action('character', {
    name: 'Taverneiro Bram', concept: 'Taverneiro', characterType: 'npc', hidden: false,
    quickNpc: {hp: 15, defense: '10', rolls: [{name: 'Persuasão', formula: '1d20+3'}]},
    npcNotes: {secret: 'Trabalha para a guilda'}
  }));
  const npc = npcRes.state.characters.find(c => c.name === 'Taverneiro Bram');
  const tokRes = await ok(await r.action('tokenAdd', {name: 'Taverneiro Bram', characterId: npc.id, x: 3, y: 3}));
  const npcToken = tokRes.state.tokens.find(t => t.characterId === npc.id);

  // Mestre atribui o NPC ao espectador
  const masterView = await r.view();
  const spectator = masterView.state.spectators[0];
  assert.ok(spectator);
  await ok(await r.action('spectatorAssignNpc', {memberId: spectator.id, npcId: npc.id}));

  // Espectador agora vê a ficha do NPC (SEM npcNotes!), pode mover o token do NPC e falar IC como ele
  const specWithNpc = await r.view(specKey);
  assert.equal(specWithNpc.characterId, npc.id);
  const npcSheet = specWithNpc.state.characters.find(c => c.id === npc.id);
  assert.equal(npcSheet.access, 'full');
  assert.equal(npcSheet.npcNotes, undefined);
  await ok(await r.action('tokenMove', {id: npcToken.id, x: 4, y: 3}, specKey));
  await ok(await r.action('chatSend', {text: 'Bem-vindos à taverna!', channel: 'ic'}, specKey));
  // Ainda não pode mover token de outro personagem
  assert.equal((await r.action('tokenMove', {id: 'lyra', x: 1, y: 1}, specKey)).status, 403);

  // Mestre alterna visão dos espectadores (players / full / none)
  await ok(await r.action('spectatorVision', {mode: 'full'}));
  assert.equal((await r.view(specKey)).state.spectatorVision, 'full');
  assert.equal((await r.action('spectatorVision', {mode: 'invalid'})).status, 400);

  // Mestre desvincula NPC -> espectador perde controle imediatamente
  await ok(await r.action('spectatorAssignNpc', {memberId: spectator.id, npcId: ''}));
  assert.equal((await r.action('tokenMove', {id: npcToken.id, x: 5, y: 3}, specKey)).status, 403);

  // Mestre remove acesso do espectador -> 403 ao consultar campanha
  await ok(await r.action('spectatorRemove', {memberId: spectator.id}));
  assert.equal((await r.call(r.base, 'GET', specKey)).status, 403);
});

test('espectador funciona com grupos ativos e atribuição de NPC oculto libera o token automaticamente', async () => {
  const r = await room();
  const specKey = 'e'.repeat(64);
  // Configura grupo para Lyra e ativa Névoa de Guerra
  const savedParty = await ok(await r.action('partySave', {name: 'Grupo Alfa'}));
  const partyId = savedParty.state.parties[0].id;
  await ok(await r.action('characterParty', {id: 'lyra', party: partyId, revealed: false}));
  await ok(await r.action('tableSettings', {fogMode: 'war', fogEnabled: true, darkness: {enabled: true, mode: 'group'}}));
  const withInvite = await ok(await r.action('spectatorInvite', {enabled: true}));
  await ok(await r.call(r.base + '/join', 'POST', withInvite.state.spectatorInvite, {key: specKey, name: 'Bia'}));

  // Espectador vê Lyra com nome real (não mascarada como ???) mesmo ela estando em um grupo
  const specView = await r.view(specKey);
  const lyraToken = specView.state.tokens.find(t => t.id === 'lyra');
  assert.ok(lyraToken);
  assert.equal(lyraToken.name, 'Lyra Vesper');
  assert.equal(specView.state.characters.some(c => c.id === 'lyra'), true);

  // Cria NPC inicialmente oculto + token oculto e atribui ao espectador
  const npcRes = await ok(await r.action('character', {name: 'Batedor Oculto', characterType: 'npc', hidden: true}));
  const npc = npcRes.state.characters.find(c => c.name === 'Batedor Oculto');
  const tokRes = await ok(await r.action('tokenAdd', {name: 'Batedor Oculto', characterId: npc.id, x: 2, y: 2, hidden: true}));
  const npcToken = tokRes.state.tokens.find(t => t.characterId === npc.id);
  const spectator = (await r.view()).state.spectators[0];
  await ok(await r.action('spectatorAssignNpc', {memberId: spectator.id, npcId: npc.id}));

  const afterAssign = await r.view(specKey);
  const assignedToken = afterAssign.state.tokens.find(t => t.id === npcToken.id);
  assert.ok(assignedToken);
  assert.equal(assignedToken.canMove, true);
  await ok(await r.action('tokenMove', {id: npcToken.id, x: 3, y: 2}, specKey));
});
