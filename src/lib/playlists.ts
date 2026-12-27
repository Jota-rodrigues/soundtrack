import { prisma } from "@/lib/prisma";
import type { PlaylistItem } from "@/lib/types";

export const PLAYLIST_WITH_RELATIONS = {
  tracks: {
    orderBy: { position: "asc" as const },
    include: { track: true },
  },
  branches: {
    orderBy: { createdAt: "asc" as const },
    include: {
      tracks: {
        orderBy: { addedAt: "asc" as const },
      },
    },
  },
};

type RawPlaylistWithRelations = NonNullable<
  Awaited<ReturnType<typeof fetchRawPlaylist>>
>;

function fetchRawPlaylist(id: string) {
  return prisma.playlist.findUnique({
    where: { id },
    include: PLAYLIST_WITH_RELATIONS,
  });
}

export function serializePlaylist(p: RawPlaylistWithRelations): PlaylistItem {
  const orderedTracks = p.tracks.map((pt) => pt.track);
  const parentTrackIds = new Set(orderedTracks.map((t) => t.id));

  return {
    id: p.id,
    name: p.name,
    description: p.description,
    coverUrl: p.coverUrl ?? orderedTracks[0]?.coverUrl ?? null,
    isSystem: p.isSystem,
    tracks: orderedTracks,
    branches: p.branches.map((b) => ({
      id: b.id,
      playlistId: p.id,
      name: b.name,
      description: b.description,
      trackIds: b.tracks
        .map((bt) => bt.trackId)
        .filter((tid) => parentTrackIds.has(tid)),
    })),
  };
}

export async function fetchSerializedPlaylist(
  id: string
): Promise<PlaylistItem | null> {
  const raw = await fetchRawPlaylist(id);
  return raw ? serializePlaylist(raw) : null;
}

export async function fetchAllSerializedPlaylists(): Promise<PlaylistItem[]> {
  const rows = await prisma.playlist.findMany({
    include: PLAYLIST_WITH_RELATIONS,
    orderBy: { createdAt: "asc" },
  });
  return rows.map(serializePlaylist);
}
