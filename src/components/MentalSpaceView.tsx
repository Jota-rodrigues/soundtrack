"use client";

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Brain, CheckCircle2, GitBranch, Plus, Trash2 } from "lucide-react";
import type { MentalNoteItem } from "@/lib/types";

const STORAGE_KEY = "st_mental_space_v1";
const COMPLETED_WAVE_1_KEY = "st_mental_space_wave1_done";
const COMPLETED_WAVE_2_KEY = "st_mental_space_wave2_done";
const COMPLETED_WAVE_3_KEY = "st_mental_space_wave3_done";
const COMPLETED_WAVE_4_KEY = "st_mental_space_wave4_done";
const COMPLETED_WAVE_5_KEY = "st_mental_space_wave5_done";
const COMPLETED_WAVE_1_IDS = new Set([
  "branching-playlists-1",
  "shuffle-play-playlist-1",
  "context-menu-track-1",
]);
const COMPLETED_WAVE_2_IDS = new Set(["desktop-app-1"]);
const COMPLETED_WAVE_3_IDS = new Set(["mobile-app-1"]);
const COMPLETED_WAVE_4_IDS = new Set([
  "soundtrack-connect-1",
  "fade-out-pause-1",
  "fix-broken-tracks-1",
  "fill-missing-lyrics-1",
  "custom-red-cursor-1",
]);
const COMPLETED_WAVE_5_IDS = new Set(["android-native-exoplayer-1"]);

const DEFAULT_NOTES: MentalNoteItem[] = [
  {
    id: "android-native-exoplayer-1",
    title: "Áudio nativo em segundo plano no Android (ExoPlayer / Media3)",
    tag: "Concluído",
    description:
      "ExoPlayer (AndroidX Media3) integrado diretamente no MediaPlaybackService.java com resolvedor nativo de stream de áudio, ponte SoundtrackAndroidNative no MainActivity.java, controles na notificação/tela de bloqueio (incluindo seek), fade-out de 0,4s, handoff automático para o YouTube IFrame apenas no modo Videoclipe/Split e integração completa com o Soundtrack Connect.",
    createdAt: "2026-12-28",
  },
  {
    id: "soundtrack-connect-1",
    title: "Trocar Dispositivo (Soundtrack Connect)",
    tag: "Concluído",
    description:
      'Menu interativo "Soundtrack Connect" na barra do player (Desktop) e no mini-player/palco (Mobile), listando dispositivos ativos em tempo real (Desktop, Galaxy A03 Core, Web). Garante saída de áudio exclusiva em um único dispositivo (sem eco) e transforma automaticamente os demais aparelhos em controle remoto ao vivo (troca de faixa, play/pause, minutagem, fila, volume e letras sincronizadas).',
    example:
      'Exemplo prático: Ouvindo no fone pelo Galaxy A03 Core e chegando no PC — basta tocar no ícone de Dispositivos e transferir a saída de áudio para o Desktop instantaneamente, continuando a usar o celular como controle remoto.',
    createdAt: "2026-12-28",
  },
  {
    id: "fade-out-pause-1",
    title: "Fade-out suave ao pausar (0,4s)",
    tag: "Concluído",
    description:
      "Ao pausar a reprodução (localmente ou via controle remoto), o áudio aplica um fade-out suave de 0,4s com curva exponencial até volume 0 antes de efetivar a pausa, e ao retomar com Play aplica micro fade-in suave de 0,18s restaurando o volume original.",
    createdAt: "2026-12-28",
  },
  {
    id: "fix-broken-tracks-1",
    title: "Corrigir faixas com áudio/duração incorretos",
    tag: "Concluído",
    description:
      "Auditoria completa das 171 faixas do catálogo contra YouTube (duração real, shorts, restrição de idade e embed). Corrigidas: Pingentão (28s -> 129s), Gravidade Luar (canal oficial 128s), DEVORANDO ESSAS PIRANH4S (8s -> 270s), FARM DE AURA INFINITA ATUALIZADO 2026 (31s -> 167s), 夜に駆ける (embed liberado 259s) e ASTA (versão oficial 7 Minutoz 170s).",
    createdAt: "2026-12-28",
  },
  {
    id: "fill-missing-lyrics-1",
    title: "Colocar letras nas músicas sem letra",
    tag: "Concluído",
    description:
      "Varredura em lote nas músicas sem letra do catálogo integrando LRCLib (letras sincronizadas .lrc) e Letras.mus.br, populando o cache de letras no banco unificado Supabase PostgreSQL.",
    createdAt: "2026-12-28",
  },
  {
    id: "custom-red-cursor-1",
    title: "Cursor customizado (+30% e tons de vermelho)",
    tag: "Concluído",
    description:
      "Bola do cursor aumentada em +30% (19px padrão / 39px em elementos interativos) com animação fluida em tons de vermelho chroma (carmesim, rubi, escarlate e rosa-neon), feedback de clique e ponto central rubi.",
    createdAt: "2026-12-28",
  },
  {
    id: "mobile-app-1",
    title: "Versão mobile do Soundtrack (APK) & Live Connection",
    tag: "Concluído",
    description:
      "Banco de dados unificado no Supabase PostgreSQL (Desktop = Mobile), sincronização em tempo real (Live Connection via Supabase Realtime Broadcast + Presence com continuidade de sessão), layout mobile touch-first com Biblioteca, Mini-Player e Palco vertical, e APK Android com reprodução em segundo plano e controles na barra de notificação/tela de bloqueio.",
    createdAt: "2026-12-27",
  },
  {
    id: "branching-playlists-1",
    title: "Ramificação de Playlist (Playlist Branching / Filtro Interno)",
    tag: "Concluído",
    description:
      "Permitir que uma única playlist principal possua ramificações (sub-filtros salvos) em vez de obrigar o usuário a manter duas playlists quase idênticas na biblioteca.",
    example:
      'Exemplo prático: A playlist "Play" (50 faixas) é a playlist "Raps" (93 faixas) com algumas músicas a menos. Com a Ramificação, existirá apenas "Raps" na biblioteca, com um seletor rápido de ramificação [Completa • Play] funcionando como um filtro inteligente.',
    createdAt: "2026-12-27",
  },
  {
    id: "shuffle-play-playlist-1",
    title: "Ordem aleatória ao tocar uma playlist",
    tag: "Concluído",
    description:
      "Ao iniciar uma playlist, oferecer a opção de tocá-la em ordem aleatória (botão Aleatório no cabeçalho da playlist, ao lado do Reproduzir). A fila gerada já deve vir embaralhada, sem repetir faixas até acabar a lista.",
    createdAt: "2026-12-27",
  },
  {
    id: "context-menu-track-1",
    title: "Menu de botão direito nas faixas",
    tag: "Concluído",
    description:
      "Ao clicar com o botão direito em uma faixa, abrir um menu de contexto com: Adicionar a uma playlist (submenu), Adicionar à fila, Tocar a seguir e Adicionar às Músicas Curtidas da biblioteca.",
    createdAt: "2026-12-27",
  },
  {
    id: "desktop-app-1",
    title: "Soundtrack como aplicativo desktop",
    tag: "Concluído",
    description:
      "Aplicativo desktop Electron com janela própria sem bordas (barra de título integrada), ícone na barra de tarefas e bandeja do sistema, controles na prévia da barra de tarefas do Windows, atalhos globais de teclas de mídia, MediaSession API e empacotamento standalone com instalador Windows (.exe).",
    createdAt: "2026-12-27",
  },
];

export function MentalSpaceView() {
  const [notes, setNotes] = useState<MentalNoteItem[]>(DEFAULT_NOTES);
  const [hydrated, setHydrated] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [tag, setTag] = useState<MentalNoteItem["tag"]>("Ideia");
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const wave1Migrated = localStorage.getItem(COMPLETED_WAVE_1_KEY) === "1";
      const wave2Migrated = localStorage.getItem(COMPLETED_WAVE_2_KEY) === "1";
      const wave3Migrated = localStorage.getItem(COMPLETED_WAVE_3_KEY) === "1";
      const wave4Migrated = localStorage.getItem(COMPLETED_WAVE_4_KEY) === "1";
      const wave5Migrated = localStorage.getItem(COMPLETED_WAVE_5_KEY) === "1";
      if (raw) {
        const parsed = JSON.parse(raw) as MentalNoteItem[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          const hasCustomFadeOut = parsed.some(
            (n) => n.id !== "fade-out-pause-1" && /fade-?out/i.test(n.title)
          );
          const savedIds = new Set(parsed.map((n) => n.id));
          const missingDefaults = DEFAULT_NOTES.filter(
            (d) =>
              !savedIds.has(d.id) &&
              !(d.id === "fade-out-pause-1" && hasCustomFadeOut)
          );
          const merged = [...missingDefaults, ...parsed].map((n) => {
            const isWave4CustomFade = !wave4Migrated && /fade-?out/i.test(n.title);
            const shouldMarkDone =
              (!wave1Migrated && COMPLETED_WAVE_1_IDS.has(n.id)) ||
              (!wave2Migrated && COMPLETED_WAVE_2_IDS.has(n.id)) ||
              (!wave3Migrated && COMPLETED_WAVE_3_IDS.has(n.id)) ||
              (!wave4Migrated && COMPLETED_WAVE_4_IDS.has(n.id)) ||
              (!wave5Migrated && COMPLETED_WAVE_5_IDS.has(n.id)) ||
              isWave4CustomFade;
            if (shouldMarkDone) {
              const latestDef = DEFAULT_NOTES.find((d) => d.id === n.id);
              return {
                ...n,
                title: latestDef?.title ?? n.title,
                description: latestDef?.description ?? n.description,
                tag: "Concluído" as const,
              };
            }
            return n;
          });
          setNotes(merged);
        }
      }
      if (!wave1Migrated) {
        localStorage.setItem(COMPLETED_WAVE_1_KEY, "1");
      }
      if (!wave2Migrated) {
        localStorage.setItem(COMPLETED_WAVE_2_KEY, "1");
      }
      if (!wave3Migrated) {
        localStorage.setItem(COMPLETED_WAVE_3_KEY, "1");
      }
      if (!wave4Migrated) {
        localStorage.setItem(COMPLETED_WAVE_4_KEY, "1");
      }
      if (!wave5Migrated) {
        localStorage.setItem(COMPLETED_WAVE_5_KEY, "1");
      }
    } catch {
      // ignore storage error
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
    } catch {
      // ignore
    }
  }, [notes, hydrated]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const item: MentalNoteItem = {
      id: `note-${Date.now()}`,
      title: title.trim(),
      tag,
      description: description.trim() || "Sem detalhes adicionais.",
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setNotes((prev) => [item, ...prev]);
    setTitle("");
    setDescription("");
    setAdding(false);
  };

  const cycleTag = (id: string) => {
    const order: MentalNoteItem["tag"][] = [
      "Próxima Feature",
      "Em Progresso",
      "Ideia",
      "Concluído",
    ];
    setNotes((prev) =>
      prev.map((n) => {
        if (n.id !== id) return n;
        const next = order[(order.indexOf(n.tag) + 1) % order.length];
        return { ...n, tag: next };
      })
    );
  };

  const removeNote = (id: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== id));
  };

  const tagStyle = (t: MentalNoteItem["tag"]) => {
    switch (t) {
      case "Próxima Feature":
        return "bg-[#E11D48]/18 text-[#FB7185] ring-[#E11D48]/40";
      case "Em Progresso":
        return "bg-amber-500/15 text-amber-300 ring-amber-500/35";
      case "Concluído":
        return "bg-emerald-500/15 text-emerald-300 ring-emerald-500/35";
      default:
        return "bg-white/[0.07] text-[#F5F5F7]/80 ring-white/[0.12]";
    }
  };

  return (
    <div className="space-y-8 pb-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.14em] font-semibold text-[#FB7185] flex items-center gap-1.5">
            <Brain className="w-3.5 h-3.5" /> Lab & Roadmap
          </p>
          <h1 className="text-2xl md:text-3xl font-bold tracking-[-0.03em] text-[#F5F5F7] mt-1">
            Espaço Mental
          </h1>
          <p className="text-xs text-[#8A8A93] mt-1 max-w-2xl">
            Quadro vivo de pendências, conceitos e próximas features do Soundtrack (também sincronizado em{" "}
            <code className="text-[#F5F5F7]">ESPACO-MENTAL.md</code> no repositório).
          </p>
        </div>

        <button
          onClick={() => setAdding((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#E11D48] hover:bg-[#BE123C] text-xs font-semibold text-white shadow-[0_8px_24px_rgba(225,29,72,0.3)] transition-all cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Nova Pendência
        </button>
      </div>

      {adding && (
        <motion.form
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          onSubmit={handleAdd}
          className="p-5 rounded-[22px] bg-[#1A1A20]/80 ring-1 ring-white/[0.1] space-y-3.5"
        >
          <div className="flex flex-wrap gap-3">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Título da feature ou pendência..."
              className="flex-1 min-w-[220px] px-3.5 py-2 rounded-[12px] bg-[#0A0A0C] ring-1 ring-white/[0.1] focus:ring-[#E11D48] text-sm text-[#F5F5F7] focus:outline-none"
            />
            <select
              value={tag}
              onChange={(e) => setTag(e.target.value as MentalNoteItem["tag"])}
              className="px-3.5 py-2 rounded-[12px] bg-[#0A0A0C] ring-1 ring-white/[0.1] text-xs font-semibold text-[#F5F5F7] focus:outline-none"
            >
              <option value="Próxima Feature">Próxima Feature</option>
              <option value="Ideia">Ideia</option>
              <option value="Em Progresso">Em Progresso</option>
              <option value="Concluído">Concluído</option>
            </select>
          </div>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Descreva como deve funcionar..."
            className="w-full px-3.5 py-2 rounded-[12px] bg-[#0A0A0C] ring-1 ring-white/[0.1] focus:ring-[#E11D48] text-sm text-[#F5F5F7] focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAdding(false)}
              className="px-4 py-1.5 rounded-full text-xs bg-white/[0.08] text-[#F5F5F7] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-full text-xs font-semibold bg-[#E11D48] text-white cursor-pointer"
            >
              Salvar no Espaço Mental
            </button>
          </div>
        </motion.form>
      )}

      <div className="grid grid-cols-1 gap-4">
        {notes.map((note) => (
          <motion.div
            key={note.id}
            layout
            className="p-6 rounded-[22px] bg-[#1A1A20]/60 ring-1 ring-white/[0.09] hover:ring-white/[0.16] transition-all space-y-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 flex-wrap">
                <GitBranch className="w-4 h-4 text-[#E11D48] shrink-0" />
                <h2 className="text-base sm:text-lg font-bold tracking-[-0.02em] text-[#F5F5F7]">
                  {note.title}
                </h2>
                <button
                  onClick={() => cycleTag(note.id)}
                  title="Clique para alternar status"
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ring-1 cursor-pointer ${tagStyle(
                    note.tag
                  )}`}
                >
                  {note.tag}
                </button>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  onClick={() => cycleTag(note.id)}
                  title="Alternar status"
                  className="p-1.5 rounded-lg text-[#8A8A93] hover:text-[#F5F5F7] hover:bg-white/[0.07] cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                </button>
                {note.id !== "branching-playlists-1" && (
                  <button
                    onClick={() => removeNote(note.id)}
                    title="Remover nota"
                    className="p-1.5 rounded-lg text-[#8A8A93] hover:text-[#E11D48] hover:bg-white/[0.07] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            <p className="text-sm text-[#F5F5F7]/85 leading-relaxed">{note.description}</p>

            {note.example && (
              <div className="p-3.5 rounded-[14px] bg-[#0A0A0C]/70 ring-1 ring-white/[0.07] text-xs text-[#8A8A93] leading-relaxed">
                {note.example}
              </div>
            )}
          </motion.div>
        ))}
      </div>
    </div>
  );
}
