"use client";

import React, { useState } from "react";
import { Loader2, Sparkles, X } from "lucide-react";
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
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl bg-[#1F1F24] border border-white/10 p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#FF4D4D]" />
            Nova Playlist / Importador
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-white/60 hover:text-white hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-white/70 mb-1">
              Nome da playlist
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Raps de Anime Treino"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0E1116] border border-white/10 text-sm text-white focus:outline-none focus:border-[#FF4D4D]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-white/70 mb-1">
              Descrição (opcional)
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Melhores faixas com clipe e letra"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0E1116] border border-white/10 text-sm text-white focus:outline-none focus:border-[#FF4D4D]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-white/70 mb-1">
              Importar faixas automaticamente (opcional — 1 música por linha)
            </label>
            <textarea
              rows={4}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder={"7 Minutoz - Rap do Itachi\nAnirap - Sukuna\nM4rkim - Vilão do Cenário"}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0E1116] border border-white/10 text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-[#FF4D4D]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full text-sm font-semibold bg-white/10 hover:bg-white/20 text-white"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || !name.trim()}
              className="px-5 py-2 rounded-full text-sm font-semibold bg-[#FF4D4D] hover:bg-[#D62828] text-white inline-flex items-center gap-2 disabled:opacity-50"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              {saving ? "Importando..." : "Criar Playlist"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
