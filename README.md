<div align="center">

<a href="#top">
  <img src="./public/assets/logos/logo-banner.jpg" alt="Soundtrack — Music. Lyrics. Videos. All in one." width="100%" />
</a>

<br />

<img src="./public/assets/logos/logo-horizontal.svg" alt="Soundtrack" height="52" />

<h3><strong>Music. Lyrics. Videos. All in one.</strong></h3>

<p>
  Player de música, letras sincronizadas e videoclipes em uma experiência desktop e web<br />
  com <strong>identidade visual imersiva</strong>, <strong>ramificação de playlists</strong> e <strong>banco local em SQLite</strong>.
</p>

<p>
  <a href="https://nextjs.org/"><img src="https://img.shields.io/badge/Next.js-16.5-000000?style=for-the-badge&logo=next.js&logoColor=white" alt="Next.js" /></a>
  <a href="https://react.dev/"><img src="https://img.shields.io/badge/React-19.3-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React" /></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" /></a>
  <a href="https://www.electronjs.org/"><img src="https://img.shields.io/badge/Electron-45.8-191970?style=for-the-badge&logo=electron&logoColor=47848F" alt="Electron" /></a>
  <a href="https://tailwindcss.com/"><img src="https://img.shields.io/badge/Tailwind_CSS-4.3-0F172A?style=for-the-badge&logo=tailwind-css&logoColor=38BDF8" alt="Tailwind CSS" /></a>
  <a href="https://www.prisma.io/"><img src="https://img.shields.io/badge/Prisma-6.19-2D3748?style=for-the-badge&logo=prisma&logoColor=white" alt="Prisma" /></a>
  <a href="https://www.sqlite.org/"><img src="https://img.shields.io/badge/SQLite-Local_DB-003B57?style=for-the-badge&logo=sqlite&logoColor=white" alt="SQLite" /></a>
  <a href="https://www.framer.com/motion/"><img src="https://img.shields.io/badge/Framer_Motion-15-0055FF?style=for-the-badge&logo=framer&logoColor=white" alt="Framer Motion" /></a>
</p>

<p>
  <img src="https://img.shields.io/github/stars/Jota-rodrigues/soundtrack?style=flat-square&color=e11d48&label=Stars" alt="GitHub Stars" />
  <img src="https://img.shields.io/github/last-commit/Jota-rodrigues/soundtrack?style=flat-square&color=f43f5e&label=Último%20Commit" alt="Last Commit" />
  <img src="https://img.shields.io/badge/Plataforma-Web%20%7C%20Windows%20Desktop%20%7C%20Android-be123c?style=flat-square" alt="Platforms" />
  <img src="https://img.shields.io/badge/Versão-0.1.0-111827?style=flat-square" alt="Version" />
</p>

<br />

<p>
  <a href="#-proposta">Proposta</a> ·
  <a href="#-diferenciais">Diferenciais</a> ·
  <a href="#-tecnologias-utilizadas">Tecnologias</a> ·
  <a href="#-arquitetura--banco-de-dados">Arquitetura</a> ·
  <a href="#-prints--identidade-visual">Layout</a> ·
  <a href="#-instalação">Instalação</a> ·
  <a href="#-roadmap">Roadmap</a>
</p>

</div>

---

## 🎯 Proposta

O **Soundtrack** nasceu para unificar tudo o que você faz enquanto ouve música em **um único lugar**, sem alternar entre abas de streaming, sites de letras e players de vídeo:

> [!IMPORTANT]
> **Ouça em áudio, assista ao videoclipe ou divida a tela (split-view) com a letra sincronizada em tempo real** — tudo com biblioteca local persistida em **SQLite via Prisma**, controles nativos no Windows e visual responsivo que reage à cor da capa da faixa.

---

## ✨ Diferenciais

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>🌿 Ramificação de Playlists (<em>Branching</em>)</h3>
      <p>
        Crie sub-recortes inteligentes dentro de uma mesma playlist sem duplicar sua biblioteca.
        Alterne entre <strong>Completa</strong> e suas ramificações com checkboxes instantâneos, filtro interno e absorção de playlists existentes em 1 clique.
      </p>
    </td>
    <td width="50%" valign="top">
      <h3>🎬 Áudio, Vídeo &amp; Split-View</h3>
      <p>
        Troque instantaneamente entre reprodução em <strong>áudio</strong>, <strong>videoclipe</strong> ou <strong>modo dividido</strong>, acompanhando cada sessão de escuta no histórico de estatísticas.
      </p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>🎤 Letras Sincronizadas com Cache</h3>
      <p>
        Busca automática com suporte a <code>letras.mus.br</code>, <code>lrclib</code> e edição manual, armazenando texto plano e <strong>LRC sincronizado</strong> localmente em <code>LyricsCache</code>.
      </p>
    </td>
    <td width="50%" valign="top">
      <h3>🖥️ Experiência Desktop Nativa (Electron)</h3>
      <p>
        Janela sem bordas com barra de título integrada, instância única, <strong>System Tray</strong>, <strong>botões de mídia na barra de tarefas do Windows</strong> (<em>Thumbar Buttons</em>), <strong>teclas globais de mídia</strong> e <code>MediaSession API</code>.
      </p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>🔀 Shuffle Inteligente &amp; Fila Editável</h3>
      <p>
        Embaralhamento real via <strong>Fisher-Yates</strong> respeitando a ramificação ativa, sem repetir faixas até o fim da lista, com fila visível e manipulável em tempo real.
      </p>
    </td>
    <td width="50%" valign="top">
      <h3>🖱️ Menu de Contexto Completo</h3>
      <p>
        Clique com o botão direito em qualquer faixa (listas, busca, fila ou player) para adicionar a playlists/ramificações, <em>Tocar a seguir</em>, curtir, abrir letra ou videoclipe.
      </p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>📊 Estatísticas &amp; Espaço Mental</h3>
      <p>
        Acompanhe o que você mais ouve através de <code>PlayEvent</code> (tempo ouvido, modo e conclusão) e organize ideias e evoluções direto no app via <strong>MentalSpaceView</strong>.
      </p>
    </td>
    <td width="50%" valign="top">
      <h3>🎨 Visual Imersivo &amp; Dinâmico</h3>
      <p>
        Ondas interativas em canvas (<code>InteractiveWaveCanvas</code>), capas com efeito 3D (<code>TiltCover</code>), cursor customizado (<code>CustomCursor</code>) e cor ambiente extraída da capa da faixa.
      </p>
    </td>
  </tr>
</table>

---

## 🛠️ Tecnologias Utilizadas

| Camada | Tecnologias | Papel no Projeto |
| :--- | :--- | :--- |
| **Frontend & UI** | `Next.js 16.5` · `React 19.3` · `TypeScript 5` · `Tailwind CSS 4.3` | App Router, interface reativa e estilização utilitária moderna |
| **Animações & Ícones** | `Framer Motion 15` · `Lucide React` | Transições fluidas, micro-interações e iconografia consistente |
| **Backend & API** | `Next.js Route Handlers` · `Cheerio` | Endpoints internos (`/api/bootstrap`, `/api/lyrics`, `/api/playlists`, `/api/search`, `/api/stats`, `/api/tracks`) e parsing de letras |
| **Banco de Dados** | `Prisma 6.19` · `SQLite` | Persistência local leve, automática e sem necessidade de servidor externo |
| **Desktop** | `Electron 45.8` · `electron-builder 26.18` | App Windows standalone com instalador NSIS, versão portátil, Tray e Thumbar |
| **Mobile** | `Android` (`Soundtrack.apk`) | Projeto Android para levar o player para o celular |

---

## 🧱 Arquitetura & Banco de Dados

### Fluxo da Aplicação

```mermaid
flowchart LR
    U[Usuário] --> UI[Interface Next.js / React 19]
    UI --> EL[Electron Shell: Tray · Thumbar · Teclas Globais]
    UI --> API[Next.js API Routes]
    API --> DB[(SQLite via Prisma ORM)]
    API --> LY[Provedores de Letras: letras.mus.br / lrclib]
    API --> YT[Integração YouTube / Metadados]
```

### Modelo de Dados (`prisma/schema.prisma`)

```mermaid
erDiagram
    Track ||--o| LyricsCache : "possui cache"
    Track ||--o{ PlaylistTrack : "compõe"
    Track ||--o{ PlaylistBranchTrack : "filtrada em"
    Track ||--o{ PlayEvent : "registra"
    Playlist ||--o{ PlaylistTrack : "contém"
    Playlist ||--o{ PlaylistBranch : "ramifica em"
    PlaylistBranch ||--o{ PlaylistBranchTrack : "agrupa"
```

---

## 🖼️ Prints & Identidade Visual

<div align="center">
  <img src="./design/brand-board-reference.jpg" alt="Brand Board — Soundtrack" width="100%" />
  <br />
  <sub><em>Brand Board &amp; Direção Visual do Soundtrack</em></sub>
</div>

<br />

<table>
  <tr>
    <td width="50%" align="center">
      <img src="./public/assets/logos/logo-dark.jpg" alt="Soundtrack Logo Dark" width="100%" />
      <br />
      <sub><strong>Identidade Dark Mode</strong></sub>
    </td>
    <td width="50%" align="center">
      <img src="./public/assets/backgrounds/red-wave-bg.jpg" alt="Soundtrack Red Wave Background" width="100%" />
      <br />
      <sub><strong>Background Atmosférico (Red Wave)</strong></sub>
    </td>
  </tr>
</table>

<details>
  <summary><b>📸 Ver ícones e variações de marca</b></summary>
  <br />
  <div align="center">
    <img src="./public/assets/logos/app-icon.svg" alt="App Icon" width="96" />
    &nbsp;&nbsp;&nbsp;&nbsp;
    <img src="./public/assets/logos/logo-mark.svg" alt="Logo Mark" width="96" />
  </div>
</details>

> [!TIP]
> Quer exibir screenshots reais das telas rodando (Player, Split-View, Ramificação de Playlists e Estatísticas)?
> Salve os prints em `public/assets/screenshots/` e substitua ou adicione abaixo usando `![Tela](public/assets/screenshots/nome.png)`.

---

## 🚀 Instalação

### Pré-requisitos

- **Node.js** `20+`
- **npm** (incluso no Node.js)
- **Git**

### 1. Clonar e instalar dependências

```bash
git clone https://github.com/Jota-rodrigues/soundtrack.git
cd soundtrack
npm install
```

### 2. Configurar banco de dados local (SQLite + Prisma)

Certifique-se de que o arquivo `.env` aponta para o SQLite local (`DATABASE_URL="file:./dev.db"`) e sincronize o schema:

```bash
npx prisma generate
npx prisma db push
```

### 3. Executar em modo Web (Desenvolvimento)

```bash
npm run dev
```

Acesse **[http://localhost:3000](http://localhost:3000)** no navegador.

---

<details>
  <summary><b>🖥️ Executar e Empacotar como Aplicativo Desktop (Windows / Electron)</b></summary>

<br />

| Comando | O que faz |
| :--- | :--- |
| `npm run desktop:dev` | Abre o app Electron conectado ao ambiente de desenvolvimento |
| `npm run desktop:start` | Gera o build `standalone` do Next.js e inicia o app desktop em produção |
| `npm run desktop:pack` | Empacota o aplicativo em diretório via `electron-builder --dir` |
| `npm run desktop:dist` | Gera o instalador **NSIS** e executável portátil para Windows |
| `npm run desktop:icons` | Regera os ícones `.ico` e `.png` do app, tray e thumbar |

</details>

<details>
  <summary><b>📱 Versão Android (APK)</b></summary>

<br />

O repositório inclui a estrutura Android em `./android/` e o pacote compilado `Soundtrack.apk` na raiz para testes em dispositivos móveis.

</details>

---

## 📂 Estrutura do Projeto

```text
soundtrack/
├── design/                # Brand board, design tokens, ícones e backgrounds originais
├── electron/              # Processo principal Electron, preload e assets (tray/thumbar/ico)
├── prisma/                # Schema Prisma e banco local SQLite (dev.db)
├── public/assets/         # Logos, ícones SVG e backgrounds servidos pelo app
├── scripts/               # Scripts de build standalone e geração de ícones desktop
├── src/
│   ├── app/               # Layout, página principal e API Routes (Next.js App Router)
│   ├── components/        # PlayerBar, NowPlayingStage, LyricsView, Sidebar, StatsView...
│   ├── context/           # PlayerContext (estado global de reprodução e fila)
│   ├── lib/               # Prisma, letras, YouTube, importação Spotify, cores e seed
│   └── types/             # Tipagens TypeScript (incluindo APIs do Electron)
└── ESPACO-MENTAL.md       # Backlog vivo de features e ideias futuras
```

---

## 🗺️ Roadmap

- [x] **Ramificação de Playlists** (*Playlist Branching* com absorção de playlists em 1 clique)
- [x] **Ordem aleatória (Fisher-Yates)** respeitando a ramificação ativa
- [x] **Menu de botão direito** completo em todas as faixas
- [x] **Soundtrack Desktop (Electron)** com System Tray, Thumbar Buttons e teclas globais de mídia
- [ ] **Evolução da versão mobile (APK)** com experiência otimizada para toque e reprodução em segundo plano

---

<div align="center">

<img src="./public/assets/logos/logo-mark.svg" alt="Soundtrack Mark" width="42" />

<br />

<sub>Feito com ❤️ por <a href="https://github.com/Jota-rodrigues"><strong>Jota-rodrigues</strong></a></sub>

<br /><br />

<a href="#top">⬆️ Voltar ao topo</a>

</div>
