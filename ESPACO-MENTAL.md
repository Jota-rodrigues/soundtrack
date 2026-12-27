# 🧠 Espaço Mental — Soundtrack (Backlog & Ideias Futuras)

Espaço vivo para registrar pendências de arquitetura, ideias de produto e próximas evoluções do **Soundtrack**.

---

## ✅ Concluídas Recentemente

### 1. Ramificação de Playlist (*Playlist Branching / Sub-filtros*)
- **Status:** `Concluído` · **Prioridade:** `Alta`
- **Solução entregue:**
  - Tabelas `PlaylistBranch` e `PlaylistBranchTrack` no Prisma/SQLite.
  - Seletor rápido de recortes no topo de qualquer playlist (`Completa` · `🌿 Ramificação` · `+ Nova Ramificação`), com **Modo de Edição da Ramificação** (checkboxes instantâneos, filtro interno, marcar/desmarcar todas, renomear e excluir ramificação).
  - Absorção inteligente de playlists existentes em 1 clique (ex.: absorver **"Play"** como ramificação oficial dentro de **"Raps"** e unificar a biblioteca na barra lateral).

### 2. Ordem aleatória ao tocar uma playlist
- **Status:** `Concluído` · **Prioridade:** `Média`
- Botão **Aleatório** no cabeçalho das playlists (respeitando a ramificação ativa) e em *Músicas Curtidas*, ao lado de *Reproduzir*. A fila já nasce embaralhada via Fisher-Yates, sem repetir faixas até acabar a lista e mantendo a ordem visível e editável no painel da Fila.

### 3. Menu de botão direito nas faixas
- **Status:** `Concluído` · **Prioridade:** `Média`
- Clique direito em qualquer faixa (listas, busca, destaque, fila e barra do player) abre menu de contexto com: **Adicionar a uma playlist** (submenu com suporte a ramificações e criação rápida de nova playlist), **Tocar a seguir**, **Adicionar à fila**, **Adicionar/Remover das Músicas Curtidas**, abertura rápida de videoclipe/letra e remoção contextual.

### 4. Soundtrack como aplicativo desktop
- **Status:** `Concluído` · **Prioridade:** `Média`
- **Solução entregue:**
  - Aplicativo desktop em **Electron** (`electron/main.cjs` + `electron/preload.cjs`) com janela própria sem bordas e barra de título integrada (`DesktopTitleBar.tsx`), bloqueio de instância única e reprodução contínua em segundo plano.
  - Ícone próprio gerado em `.ico`/`.png` (`electron/assets/`), **bandeja do sistema (System Tray)** com controles de mídia e minimizar-para-bandeja, além de **botões de reprodução na prévia da barra de tarefas do Windows** (`setThumbarButtons`).
  - Suporte a **teclas globais de mídia** (`MediaPlayPause`, `MediaNextTrack`, `MediaPreviousTrack`, `MediaStop`) + `navigator.mediaSession` com metadados e capa da faixa.
  - Empacotamento Next.js `output: "standalone"` com Prisma/SQLite automático em `userData` e scripts `desktop:dev`, `desktop:start`, `desktop:pack` e `desktop:dist` via `electron-builder` (instalador NSIS + executável portátil Windows).

---

## 📌 Próximas Pendências

### 5. Versão mobile (APK)
- **Status:** `Próxima Feature` · **Prioridade:** `Média`
- Caminho provável: **PWA** instalável primeiro e depois empacotar com **Capacitor** (ou TWA) para gerar o `.apk`, com reprodução em segundo plano e layout de toque.
