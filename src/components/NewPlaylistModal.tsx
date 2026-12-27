"use client";

import React, { useState } from "react";
import { Loader2, X } from "lucide-react";
import { usePlayer } from "@/context/PlayerContext";

export function NewPlaylistModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { setPlaylists } = usePlayer();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [importText, setImportText] = useState("");
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const importLines = importText
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean);

      const res = await fetch("/api/playlists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim() || undefined,
          importLines,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.playlist) {
          setPlaylists((prev) => [...prev, data.playlist]);
        }
        setName("");
        setDescription("");
        setImportText("");
        onClose();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-[24px] bg-[#141418]/95 backdrop-blur-2xl ring-1 ring-white/[0.1] p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-5">
          <div>
            <p className="text-[11px] uppercase tracking-[0.12em] font-semibold text-[#8A8A93]">
              Biblioteca
            </p>
            <h2 className="text-lg font-bold tracking-[-0.02em] text-[#F5F5F7]">
              Nova Playlist / Importador
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-[#8A8A93] hover:text-[#F5F5F7] hover:bg-white/[0.08] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#8A8A93] mb-1.5">
              Nome da playlist
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Raps de Anime Favoritos"
              className="w-full px-3.5 py-2.5 rounded-[14px] bg-[#0A0A0C] ring-1 ring-white/[0.1] focus:ring-[#E11D48] text-sm text-[#F5F5F7] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#8A8A93] mb-1.5">
              Descrição (opcional)
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Seleção com capas de álbum, letras e videoclipes"
              className="w-full px-3.5 py-2.5 rounded-[14px] bg-[#0A0A0C] ring-1 ring-white/[0.1] focus:ring-[#E11D48] text-sm text-[#F5F5F7] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#8A8A93] mb-1.5">
              Importar faixas em lote (links do Spotify ou &ldquo;Artista - Música&rdquo;, 1 por linha)
            </label>
            <textarea
              rows={4}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder={"https://open.spotify.com/track/...\n7 Minutoz - Rap do Itachi\nAnirap - Sukuna"}
              className="w-full px-3.5 py-2.5 rounded-[14px] bg-[#0A0A0C] ring-1 ring-white/[0.1] focus:ring-[#E11D48] text-sm text-[#F5F5F7] placeholder:text-[#8A8A93]/50 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full text-xs font-semibold bg-white/[0.08] hover:bg-white/[0.14] text-[#F5F5F7] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || !name.trim()}
              className="px-5 py-2 rounded-full text-xs font-semibold bg-[#E11D48] hover:bg-[#BE123C] text-white inline-flex items-center gap-2 disabled:opacity-45 cursor-pointer"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {saving ? "Sincronizando..." : "Criar Playlist"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
