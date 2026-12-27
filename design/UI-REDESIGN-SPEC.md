# Soundtrack — UI/UX Redesign Specification (Apple Music × Spotify Crimson Edition)

## 1. Paleta & Superfícies

| Token | Valor | Aplicação |
| :--- | :--- | :--- |
| `background` | `#0A0A0C` | Base near-black da janela |
| `surface` | `#141418` (`75–82%` + `backdrop-blur-2xl`) | Sidebar, Workspace, Dock flutuante e Fila |
| `surfaceElevated` | `#1A1A20` | Cards analíticos, popovers e estados elevados |
| `hairline` | `rgba(255, 255, 255, 0.08)` | Bordas `1px` sutis (`ring-1 ring-white/[0.08]`) |
| `primary` | `#E11D48` | Assinatura Crimson em estados ativos, progresso e coração |
| `glow` / `deep` / `blood` | `#FB7185` / `#7F1D1D` / `#450A0A` | Luz ambiente, ondas WebGL e gradientes contidos |
| `text` / `muted` | `#F5F5F7` / `#8A8A93` | Hierarquia editorial de leitura |

## 2. Tipografia, Raios & Espaçamento

- **Família:** `-apple-system, BlinkMacSystemFont, "SF Pro Display", Inter, system-ui, sans-serif`
- **Tracking & Números:** Headlines com `tracking-[-0.03em]`; durações, contadores e timestamps com `tabular-nums`.
- **Letras (Lyrics Stage):** `28px → 44px`, `font-extrabold (800)`, `leading-[1.18]`, agrupadas por **fala / estrofe** (`space-y-9`), fala ativa em `#FFFFFF` com sublinhado branco `3px` e máscara vertical suave nas extremidades.
- **Escala Squircle:** Painéis `24px`, Dock flutuante `22px`, Cards `18–20px`, Capas em prateleiras `16px`, Miniaturas da lista `10px`.

## 3. Implementações 3D, WebGL & Motion

| Recurso | Componente | Tecnologia & Parâmetros |
| :--- | :--- | :--- |
| **Ondas Crimson Interativas** | `InteractiveWaveCanvas.tsx` | WebGL1 GLSL fragment shader + textura dinâmica `32x16`. Movimento base lento (`0.34x`); hover acumula fase local (`+2.55 rad/s`) e aplica Vogel Disk Blur (9 amostras) apenas no raio do cursor, com decaimento exponencial suave (`2.2/s`). |
| **Tilt 3D & Reflexo em Capas** | `TiltCover.tsx` | `framer-motion` (`useMotionValue`, `useSpring`, `stiffness: 260, damping: 24`, `perspective: 950px`) + brilho especular radial e reflexo inferior com blur. |
| **Transição 3D do Palco** | `NowPlayingStage.tsx` | `AnimatePresence` + spring (`rotateY: ±12deg`, `scale: 0.94 → 1`, `stiffness: 260, damping: 26`) entre Capa, Videoclipe, Letra e Split, mantendo o mesmo `YT.Player` sem recarregar. |
| **Cor Ambiente da Capa** | `ambient-color.ts` | Amostragem HSL em canvas `20x20` da capa 1:1 oficial para tingir o fundo da Letra e o brilho do Palco (`transition: 700ms`). |
| **Dock Flutuante & Botão Magnético** | `PlayerBar.tsx` | Dock frosted glass visionOS + `MagneticPlayButton` (`dx * 0.24`, spring `stiffness: 360, damping: 22`). |
| **Cursor Reativo Sutil** | `CustomCursor.tsx` | Anel translúcido crimson (`14px → 30px` em elementos interativos) apenas em `pointer: fine`, desativado em `prefers-reduced-motion`. |
