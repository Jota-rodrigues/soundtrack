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

### 5. Versão mobile do Soundtrack (APK) & Live Connection
- **Status:** `Concluído` · **Prioridade:** `Alta`
- **Solução entregue:**
  - **Banco de Dados & Backend Unificados:** Migração do SQLite local para **Supabase PostgreSQL** compartilhado entre Desktop (Electron) e Mobile (Render + APK), unificando em tempo real catálogo, músicas curtidas, playlists/ramificações, fila, cache de letras e estatísticas (`/stats`).
  - **Live Connection (Desktop ↔ Mobile):** Sincronização em tempo real via **Supabase Realtime (Broadcast + Presence)** + sessão persistida em nuvem (`PlaybackSession`), espelhando instantaneamente faixa atual, fila, play/pause, minutagem compensada e continuidade ao reabrir o app.
  - **UI Mobile Touch-First & APK Android:** Barra inferior completa com aba de Biblioteca, mini-player flutuante de toque, palco em tela cheia (Capa/Vinil, Videoclipe, Letra Sincronizada e Split vertical) e empacotamento Android (`.apk`) via Capacitor + `MediaPlaybackService` nativo em segundo plano com controles na barra de notificação e tela de bloqueio.

### 6. Trocar Dispositivo (Soundtrack Connect)
- **Status:** `Concluído` · **Prioridade:** `Alta`
- **Solução entregue:**
  - Menu **Soundtrack Connect** (`DeviceConnectMenu.tsx`) integrado à barra do player (Desktop) e ao mini-player/palco (Mobile), listando dispositivos ativos em tempo real (ex.: **Desktop** e **Galaxy A03 Core**).
  - **Exclusividade de saída de áudio (sem eco):** Apenas o dispositivo escolhido reproduz o áudio no player YouTube; os demais aparelhos entram automaticamente em modo **Controle Remoto em tempo real** (troca de faixa, play/pause, scrubber de minutagem, fila, volume/mudo e letras sincronizadas fluindo via relógio sincronizado).
  - Fallback automático quando o aparelho ativo se desconecta.

### 7. Fade-out suave ao pausar (0,4s)
- **Status:** `Concluído` · **Prioridade:** `Média`
- Ao pausar uma faixa (localmente ou via controle remoto), o volume reduz gradualmente até 0 em **0,4s** com curva exponencial suave antes de efetivar a pausa, e ao retomar com Play realiza micro fade-in (0,18s) restaurando o volume configurado.

### 8. Corrigir faixas com áudio ou duração incorretos
- **Status:** `Concluído` · **Prioridade:** `Alta`
- Auditoria completa do catálogo (171 faixas) com correção de vídeos curtos/shorts, indisponíveis ou bloqueados para embed: **Pingentão** (`28s → 129s`), **Gravidade Luar** (canal oficial `128s`), **DEVORANDO ESSAS PIRANH4S** (`8s → 270s`), **FARM DE AURA INFINITA ATUALIZADO 2026** (`31s → 167s`), **夜に駆ける** (embed liberado `259s`) e **ASTA** (versão oficial 7 Minutoz `170s`).

### 9. Preencher letras faltantes no catálogo
- **Status:** `Concluído` · **Prioridade:** `Média`
- Preenchimento em lote das letras faltantes no banco unificado (Supabase PostgreSQL) via **LRCLib** (letras sincronizadas `.lrc`) e **Letras.mus.br**.

### 10. Cursor customizado do Soundtrack (+30% e tons de vermelho)
- **Status:** `Concluído` · **Prioridade:** `Baixa`
- Cursor customizado aumentado em **+30%** (`19px` padrão / `39px` em hover), com animação chroma contínua em tons de vermelho (carmesim, rubi, escarlate e rosa-neon), ponto central rubi e feedback de clique.

---

### 11. Áudio nativo em segundo plano no Android (ExoPlayer / Media3)
- **Status:** `Concluído` · **Prioridade:** `Alta`
- **Solução entregue:**
  - Integração do **AndroidX Media3 ExoPlayer (`1.5.1`)** diretamente no `MediaPlaybackService.java` com `AudioAttributes` (`USAGE_MEDIA` / `AUDIO_CONTENT_TYPE_MUSIC`), foco automático de áudio, `WakeLock`/`WifiLock` e resolvedor nativo de stream YouTube (InnerTube `ANDROID` + fallback `IOS` com cache em memória).
  - Ponte nativa estendida em `MainActivity.java` (`SoundtrackAndroidNative`: `hasNativeAudio`, `nativeLoadTrack`, `nativePlay`, `nativePause`, `nativeSeekTo`, `nativeSetVolume`, `nativeStopAudio`) emitindo eventos contínuos `st-native-player-state` (posição, duração, estado, geração) + controles na notificação/tela de bloqueio com barra de seek.
  - Orquestração dual no `PlayerContext.tsx`: no APK Android (fora do modo Videoclipe/Split), o ExoPlayer nativo assume o áudio mantendo reprodução contínua com o app minimizado ou tela desligada, além de fade-out de 0,4s, troca automática de faixa, handoff instantâneo para o YouTube IFrame ao abrir Videoclipe/Split e silenciamento automático pelo **Soundtrack Connect**.

---

## 📌 Próximas Pendências

*(Todas as features e ideias atuais estão concluídas!)*
