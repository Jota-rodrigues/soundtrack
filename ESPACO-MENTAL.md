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
