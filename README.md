<div align="center">

<img src="public/cover.webp" alt="Forja de Mesas" width="760" style="border-radius: 16px;" />

# ⬡ Forja de Mesas

**Sua mesa de RPG virtual em português — gratuita, privada, sem assinatura e feita para qualquer sistema.**

<p>
  <a href="https://github.com/sevenoaoj/forja-de-mesas/releases/latest"><img src="https://img.shields.io/github/v/release/sevenoaoj/forja-de-mesas?label=Baixar%20Última%20Versão&style=for-the-badge&color=b18cf8" alt="Última Release" /></a>
  <img src="https://img.shields.io/badge/Linux_x64-Executável_Pronto-34d399?style=for-the-badge&logo=linux&logoColor=white" alt="Linux x64" />
  <img src="https://img.shields.io/badge/Node.js-%E2%89%A5_22.13-1c1c2c?style=for-the-badge&logo=node.js&logoColor=34d399" alt="Node.js 22.13+" />
  <img src="https://img.shields.io/badge/Depend%C3%AAncias-Zero-f5b963?style=for-the-badge" alt="Zero dependências" />
</p>

<p>
  <a href="https://github.com/sevenoaoj/forja-de-mesas/releases/latest"><b>⬇️ Baixar para Linux</b></a> ·
  <a href="#-comece-em-3-passos"><b>🚀 Comece em 3 Passos</b></a> ·
  <a href="#-o-que-a-forja-oferece"><b>✨ Recursos</b></a> ·
  <a href="#-perguntas-frequentes"><b>❓ FAQ</b></a>
</p>

</div>

---

## 🎲 O que é a Forja de Mesas?

A **Forja de Mesas** é um aplicativo de RPG de mesa que roda direto no seu computador e permite que seus amigos entrem na sessão pelo **navegador do PC ou do celular** — sem criar contas, sem instalar nada e sem mensalidades.

Seus mapas, fichas, trilhas sonoras, notas e segredos ficam **100% salvos no seu computador**, sob o seu controle.

---

## ✨ O que a Forja oferece

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>🗺️ Mesa Virtual em Tela Cheia</h3>
      <ul>
        <li>Mapas com grade calibrável, zoom livre, régua de percurso e pings em tempo real.</li>
        <li><b>Névoa de guerra</b>, escuridão, iluminação dinâmica, paredes, portas e janelas.</li>
        <li>Clima animado (chuva, neve, tempestade, brasas, neblina), iniciativa e tokens que reagem à sua voz.</li>
        <li>Painel lateral com abas rápidas para <b>Dados</b>, <b>Chat</b>, <b>Combate</b> e <b>Tokens</b>.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>🧩 Estúdio de Fichas (Qualquer Sistema)</h3>
      <ul>
        <li>Crie a ficha exata do seu RPG com <b>arrastar e soltar</b> e prévia ao vivo.</li>
        <li>Adicione atributos, barras de recurso coloridas, marcações, textos, perícias, habilidades e botões de rolagem.</li>
        <li>Escolha o <b>dado-base do seu sistema</b> (<code>1d20</code>, <code>2d6</code>, <code>3d6</code>, <code>1d100</code> ou livre) e crie vários modelos na mesma campanha.</li>
        <li>Exporte e importe modelos em <code>.forja.json</code>.</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>🛡️ Escudo do Mestre & Imersão</h3>
      <ul>
        <li>Separado entre <b>Condução ao vivo</b> e <b>Preparação & Roteiro</b>, com indicação clara do que é <b>Ao vivo</b> e do que é <b>Privado</b>.</li>
        <li>Cartões de referência, checklists, tabelas sorteáveis e <b>Cofre de notas com Canvas</b> (compatível com Obsidian).</li>
        <li><b>Narração privada</b> estilizada para jogadores específicos e <b>Cinemáticas</b> em tela cheia com vídeo, imagem e trilha.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>🎵 Áudio, Inventário & Diário</h3>
      <ul>
        <li><b>Trilha sonora sincronizada</b> (YouTube com fades) + <b>Soundboard</b> com pacotes de efeitos sonoros prontos para baixar.</li>
        <li><b>Itens interativos no mapa</b> (coletáveis com animação), documentos/cartas/celulares legíveis e biblioteca de PDFs.</li>
        <li><b>Diário de campanha</b> com pistas, locais e missões compartilháveis com todo o grupo ou apenas jogadores escolhidos.</li>
        <li><b>Backup completo</b> em um único arquivo <code>.forja</code> e código compacto <code>FORJA-...</code> para recuperar acesso.</li>
      </ul>
    </td>
  </tr>
</table>

---

## 🚀 Comece em 3 Passos

### Para o Mestre (quem hospeda a mesa)

#### Opção 1 — Executável Linux (recomendado, não precisa instalar Node.js)
1. Baixe `forja-de-mesas-linux-x64` na página de [**Releases**](https://github.com/sevenoaoj/forja-de-mesas/releases/latest).
2. Dê permissão de execução e inicie:
   ```sh
   chmod +x forja-de-mesas-linux-x64
   ./forja-de-mesas-linux-x64
   ```
3. Abra [**http://localhost:3000**](http://localhost:3000), crie sua campanha e clique em **Convidar** para gerar o link da mesa.

#### Opção 2 — Rodar direto com Node.js (Linux, macOS ou Windows)
Requer apenas **Node.js 22.13+** (sem `npm install`, zero dependências externas):
```sh
git clone https://github.com/sevenoaoj/forja-de-mesas.git
cd forja-de-mesas
npm start
```

### Para os Jogadores
1. Abra o **link de convite** enviado pelo mestre no navegador (PC ou celular).
2. Escolha uma ficha disponível ou crie seu personagem.
3. Pronto — você já está na mesa!

---

## ❓ Perguntas Frequentes

<details>
<summary><b>Os jogadores precisam baixar ou instalar alguma coisa?</b></summary>
<br>
Não! Apenas o mestre executa o programa no computador. Todos os jogadores entram direto pelo navegador (no PC ou no celular) usando o link de convite.
</details>

<details>
<summary><b>Funciona para jogar presencialmente no celular ou online pela internet?</b></summary>
<br>
Sim para os dois:
<ul>
  <li><b>Na mesma rede Wi-Fi (mesa presencial):</b> já funciona automaticamente — basta abrir o endereço <code>http://IP-DO-PC:3000</code> exibido no terminal.</li>
  <li><b>Pela internet (mesa online):</b> exponha a porta 3000 com o túnel ou domínio HTTPS de sua preferência e defina <code>FORJA_PUBLIC_URL=https://seu-endereco</code> ao iniciar.</li>
</ul>
</details>

<details>
<summary><b>Onde ficam salvas minhas campanhas e arquivos?</b></summary>
<br>
Tudo fica salvo localmente no seu computador em <code>~/.local/share/forja-de-mesas</code> (ou no diretório definido em <code>FORJA_DATA_DIR</code>). O servidor também cria backups automáticos antes de iniciar e você pode baixar um backup completo <code>.forja</code> a qualquer momento em <b>Backup e acesso</b>.
</details>

<details>
<summary><b>E se um jogador trocar de celular ou limpar o navegador?</b></summary>
<br>
Em <b>Meu acesso</b>, cada participante pode copiar seu código compacto (<code>FORJA-...</code>) ou link direto de acesso. Se alguém perder o código, o mestre pode reemitir o acesso daquela ficha sem perder nenhum dado, diário ou mensagem.
</details>

---

## 🛠️ Opções Avançadas & Desenvolvimento

<details>
<summary><b>Configurações do servidor, acesso remoto, diagnóstico e recuperação</b></summary>

- **Trocar porta ou pasta de dados:**
  ```sh
  PORT=3001 FORJA_DATA_DIR=/caminho/dos/dados npm start
  ```
- **Definir endereço público para os convites:**
  ```sh
  FORJA_PUBLIC_URL=https://mesa.exemplo.com npm start
  ```
- **Restringir apenas ao próprio computador:** `npm start -- --local` (ou `./forja-de-mesas-linux-x64 --local`).
- **Diagnosticar rede local (PC ↔ Celular):** `./forja-de-mesas-linux-x64 --diagnose`.
- **Recuperar acesso de campanha ou jogador pelo terminal (somente leitura):**
  ```sh
  npm run recover -- --list
  npm run recover -- ID-DA-CAMPANHA
  npm run recover -- ID-DA-CAMPANHA --character=NomeDoPersonagem
  ```

</details>

<details>
<summary><b>Testes, build do Worker e empacotamento Linux</b></summary>

```sh
npm test                  # Executa toda a suíte node:test
npm run build             # Gera o pacote ESM do Worker em dist/server/
./scripts/build-linux.sh  # Gera o executável autônomo em releases/
```

</details>

<details>
<summary><b>Documentação técnica e guias aprofundados</b></summary>

- [Mesa Virtual e Ferramentas](MESA-VIRTUAL.md) · [Mesa ao Vivo](MESA-AO-VIVO.md) · [Mapa e Névoa](MAPA-E-NEVOA.md) · [Escuridão e Visão](ESCURIDAO-E-VISAO.md)
- [Fichas Universais](FICHAS-UNIVERSAIS.md) · [Ficha Modular](FICHA-MODULAR.md) · [Cores e Recursos](FICHA-RECURSOS.md) · [Histórico de Fichas](HISTORICO-FICHAS.md)
- [Escudo do Mestre](ESCUDO-MESTRE.md) · [Cenas e Sessões](CENAS-E-SESSOES.md) · [Narração Privada](NARRACAO-MESTRE.md) · [Rolagens](ROLAGENS.md)
- [Diário da Campanha](DIARIO-CAMPANHA.md) · [Inventário](INVENTARIO.md) · [Itens na Mesa](ITENS-NA-MESA.md) · [Áudio](AUDIO-RPG.md) · [Soundboard](SOUNDBOARD.md) · [Backup](BACKUP-CAMPANHA.md)

</details>
