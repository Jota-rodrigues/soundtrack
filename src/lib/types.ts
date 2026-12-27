export type StageMode = "cover" | "video" | "lyrics" | "split";

export interface TrackItem {
  id: string;
  youtubeId: string;
  title: string;
  artist: string;
  album?: string | null;
  genre: string;
  durationSec: number;
  coverUrl: string;
  isLiked: boolean;
  lyricsUrl?: string | null;
}

export interface QueueEntry {
  uid: string;
  track: TrackItem;
}

export interface LyricsData {
  trackId: string;
  source: string;
  sourceUrl?: string | null;
  plainLyrics: string;
  syncedLrc?: string | null;
}

export interface PlaylistItem {
  id: string;
  name: string;
  description?: string | null;
  coverUrl?: string | null;
  tracks: TrackItem[];
}

export interface MentalNoteItem {
  id: string;
  title: string;
  tag: "Próxima Feature" | "Ideia" | "Em Progresso" | "Concluído";
  description: string;
  example?: string;
  createdAt: string;
}
