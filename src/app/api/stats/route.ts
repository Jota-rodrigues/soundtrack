import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

function getStartDate(range: string | null): Date | null {
  const now = new Date();
  switch (range) {
    case "today":
      return new Date(now.getFullYear(), now.getMonth(), now.getDate());
    case "7d":
      return new Date(now.getTime() - 7 * 86400 * 1000);
    case "30d":
      return new Date(now.getTime() - 30 * 86400 * 1000);
    case "6m":
      return new Date(now.getTime() - 180 * 86400 * 1000);
    default:
      return null;
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      trackId: string;
      listenedSec: number;
      mode?: "audio" | "video" | "split";
      completed?: boolean;
    };

    if (!body.trackId || typeof body.listenedSec !== "number") {
      return NextResponse.json({ error: "Dados inválidos" }, { status: 400 });
    }

    const event = await prisma.playEvent.create({
      data: {
        trackId: body.trackId,
        listenedSec: Math.max(0, Math.round(body.listenedSec)),
        mode: body.mode ?? "audio",
        completed: Boolean(body.completed),
      },
    });

    return NextResponse.json({ event });
  } catch (error) {
    console.error("Stats POST error:", error);
    return NextResponse.json({ error: "Erro ao registrar estatística" }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  try {
    const range = req.nextUrl.searchParams.get("range") ?? "all";
    const startDate = getStartDate(range);

    const events = await prisma.playEvent.findMany({
      where: startDate ? { startedAt: { gte: startDate } } : undefined,
      include: { track: true },
      orderBy: { startedAt: "desc" },
    });

    let totalSeconds = 0;
    let totalPlays = events.length;
    const trackMap = new Map<
      string,
      { track: (typeof events)[0]["track"]; plays: number; seconds: number }
    >();
    const artistMap = new Map<string, { artist: string; plays: number; seconds: number; coverUrl: string }>();
    const genreMap = new Map<string, { genre: string; plays: number; seconds: number }>();
    const modeMap = new Map<string, number>([
      ["audio", 0],
      ["video", 0],
      ["split", 0],
    ]);
    const hourBuckets = Array.from({ length: 24 }, (_, hour) => ({ hour, seconds: 0 }));
    const activeDays = new Set<string>();

    for (const ev of events) {
      totalSeconds += ev.listenedSec;
      const dayKey = ev.startedAt.toISOString().slice(0, 10);
      activeDays.add(dayKey);
      hourBuckets[ev.startedAt.getHours()].seconds += ev.listenedSec;
      modeMap.set(ev.mode, (modeMap.get(ev.mode) ?? 0) + ev.listenedSec);

      const tEntry = trackMap.get(ev.trackId) ?? {
        track: ev.track,
        plays: 0,
        seconds: 0,
      };
      tEntry.plays += 1;
      tEntry.seconds += ev.listenedSec;
      trackMap.set(ev.trackId, tEntry);

      const mainArtist = ev.track.artist.split(",")[0].trim();
      const aEntry = artistMap.get(mainArtist) ?? {
        artist: mainArtist,
        plays: 0,
        seconds: 0,
        coverUrl: ev.track.coverUrl,
      };
      aEntry.plays += 1;
      aEntry.seconds += ev.listenedSec;
      artistMap.set(mainArtist, aEntry);

      const gEntry = genreMap.get(ev.track.genre) ?? {
        genre: ev.track.genre,
        plays: 0,
        seconds: 0,
      };
      gEntry.plays += 1;
      gEntry.seconds += ev.listenedSec;
      genreMap.set(ev.track.genre, gEntry);
    }

    const topTracks = Array.from(trackMap.values())
      .sort((a, b) => b.plays - a.plays || b.seconds - a.seconds)
      .slice(0, 10);

    const topArtists = Array.from(artistMap.values())
      .sort((a, b) => b.seconds - a.seconds || b.plays - a.plays)
      .slice(0, 8);

    const topGenres = Array.from(genreMap.values())
      .sort((a, b) => b.seconds - a.seconds || b.plays - a.plays)
      .map((g) => ({
        ...g,
        percentage: totalSeconds > 0 ? Math.round((g.seconds / totalSeconds) * 100) : 0,
      }));

    return NextResponse.json({
      summary: {
        totalSeconds,
        totalPlays,
        uniqueTracks: trackMap.size,
        uniqueArtists: artistMap.size,
        activeDays: activeDays.size,
      },
      topTracks,
      topArtists,
      topGenres,
      modeBreakdown: {
        audio: modeMap.get("audio") ?? 0,
        video: modeMap.get("video") ?? 0,
        split: modeMap.get("split") ?? 0,
      },
      hourBuckets,
      recentPlays: events.slice(0, 12),
    });
  } catch (error) {
    console.error("Stats GET error:", error);
    return NextResponse.json({ error: "Erro ao carregar estatísticas" }, { status: 500 });
  }
}
