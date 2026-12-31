import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { fetchLyricsCascade, fetchLyricsFromLetrasUrl } from "@/lib/lyrics";

export async function GET(req: NextRequest) {
  const trackId = req.nextUrl.searchParams.get("trackId");
  const refresh = req.nextUrl.searchParams.get("refresh") === "1";

  if (!trackId) {
    return NextResponse.json({ error: "trackId obrigatório" }, { status: 400 });
  }

  try {
    const track = await prisma.track.findUnique({
      where: { id: trackId },
      include: { lyrics: true },
    });

    if (!track) {
      return NextResponse.json({ error: "Música não encontrada" }, { status: 404 });
    }

    if (track.lyrics && !refresh) {
      return NextResponse.json({ lyrics: track.lyrics });
    }

    const fetched = await fetchLyricsCascade(
      track.title,
      track.artist,
      track.lyricsUrl,
      track.durationSec,
      track.youtubeId
    );
    if (!fetched) {
      return NextResponse.json({ lyrics: null });
    }

    const saved = await prisma.lyricsCache.upsert({
      where: { trackId: track.id },
      update: {
        source: fetched.source,
        sourceUrl: fetched.sourceUrl ?? null,
        plainLyrics: fetched.plainLyrics,
        syncedLrc: fetched.syncedLrc ?? null,
      },
      create: {
        trackId: track.id,
        source: fetched.source,
        sourceUrl: fetched.sourceUrl ?? null,
        plainLyrics: fetched.plainLyrics,
        syncedLrc: fetched.syncedLrc ?? null,
      },
    });

    return NextResponse.json({ lyrics: saved });
  } catch (error) {
    console.error("Lyrics GET error:", error);
    return NextResponse.json({ error: "Erro ao buscar letra" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      trackId: string;
      letrasUrl?: string;
      plainLyrics?: string;
    };

    if (!body.trackId) {
      return NextResponse.json({ error: "trackId obrigatório" }, { status: 400 });
    }

    if (body.letrasUrl && body.letrasUrl.includes("letras.mus.br")) {
      const fetched = await fetchLyricsFromLetrasUrl(body.letrasUrl);
      if (!fetched) {
        return NextResponse.json({ error: "Não foi possível extrair a letra dessa URL" }, { status: 422 });
      }
      await prisma.track.update({
        where: { id: body.trackId },
        data: { lyricsUrl: body.letrasUrl },
      });
      const saved = await prisma.lyricsCache.upsert({
        where: { trackId: body.trackId },
        update: {
          source: "letras.mus.br",
          sourceUrl: body.letrasUrl,
          plainLyrics: fetched.plainLyrics,
          syncedLrc: null,
        },
        create: {
          trackId: body.trackId,
          source: "letras.mus.br",
          sourceUrl: body.letrasUrl,
          plainLyrics: fetched.plainLyrics,
        },
      });
      return NextResponse.json({ lyrics: saved });
    }

    if (body.plainLyrics && body.plainLyrics.trim()) {
      const saved = await prisma.lyricsCache.upsert({
        where: { trackId: body.trackId },
        update: {
          source: "manual",
          plainLyrics: body.plainLyrics.trim(),
          syncedLrc: null,
        },
        create: {
          trackId: body.trackId,
          source: "manual",
          plainLyrics: body.plainLyrics.trim(),
        },
      });
      return NextResponse.json({ lyrics: saved });
    }

    return NextResponse.json({ error: "Informe letrasUrl ou plainLyrics" }, { status: 400 });
  } catch (error) {
    console.error("Lyrics POST error:", error);
    return NextResponse.json({ error: "Erro ao salvar letra" }, { status: 500 });
  }
}
