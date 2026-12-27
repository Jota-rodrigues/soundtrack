# 🧠 Espaço Mental — Soundtrack (Backlog & Ideias Futuras)

Espaço vivo para registrar pendências de arquitetura, ideias de produto e próximas evoluções do **Soundtrack**.

---

## 📌 Pendências Prioritárias

### 1. Ramificação de Playlist (*Playlist Branching / Sub-filtros*)
- **Status:** `Planejado` · **Prioridade:** `Alta`
- **Problema real:** Hoje a playlist **"Play"** (50 músicas) é essencialmente a playlist **"Raps"** (93 músicas) com algumas faixas a menos. Ter as duas separadas gera duplicação na biblioteca e obriga a adicionar lançamentos novos nos dois lugares.
- **Ideia da solução:**
  - Transformar uma playlist-mãe (ex.: **"Raps"**) em uma playlist com **Ramificações (*Branches* / Modos de Filtro)**.
  - No cabeçalho da playlist **"Raps"**, exibir pílulas de modo: `Completa (93)` · `🌿 Play (50)` · `+ Nova Ramificação`.
  - Cada ramificação funciona como uma *view filtrada* (lista de inclusão ou exclusão sobre as faixas da playlist-mãe), mantendo **uma única playlist na barra lateral** com múltiplos recortes rápidos para diferentes momentos.
- **Próximos passos técnicos quando formos implementar:**
  1. Criar tabela `PlaylistBranch` (`id`, `playlistId`, `name`, `includedTrackIds` ou `PlaylistBranchTrack`).
  2. Adicionar seletor de ramificação no topo da view de Playlist e botão *"Modo de Edição da Ramificação"* (checkboxes rápidos para incluir/ocultar faixas naquela branch).
  3. Permitir mesclar playlists existentes (ex.: absorver `"Play"` como ramificação oficial dentro de `"Raps"` com 1 clique).


---

### 2. Ordem aleatória ao tocar uma playlist
- **Status:** `Planejado` · **Prioridade:** `Média`
- Botão **Aleatório** no cabeçalho da playlist (ao lado de *Reproduzir*). A fila já nasce embaralhada, sem repetir faixas até acabar a lista.

### 3. Menu de botão direito nas faixas
- **Status:** `Planejado` · **Prioridade:** `Média`
- Clique direito em uma faixa abre menu de contexto: **Adicionar a uma playlist** (submenu), **Adicionar à fila**, **Tocar a seguir** e **Adicionar às Músicas Curtidas**.

### 4. Soundtrack como aplicativo desktop
- **Status:** `Ideia` · **Prioridade:** `Média`
- App instalável com janela própria, ícone na barra de tarefas e teclas de mídia, como o Spotify atual. Opções: **Tauri** (leve) ou **Electron** (mais compatível com o player do YouTube).

### 5. Versão mobile (APK)
- **Status:** `Ideia` · **Prioridade:** `Média`
- Caminho provável: **PWA** instalável primeiro e depois empacotar com **Capacitor** (ou TWA) para gerar o `.apk`, com reprodução em segundo plano e layout de toque.
