import { connection, NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { TrackItem } from "@/lib/types";

const SESSION_ID = "global";

function safeParseTracks(raw: string | null | undefined): TrackItem[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as TrackItem[]) : [];
  } catch {
    return [];
  }
}

export async function GET(req: NextRequest) {
  await connection();
  void req.nextUrl.searchParams.get("t");

  try {
    const session = await prisma.playbackSession.findUnique({
      where: { id: SESSION_ID },
    });

    if (!session || (!session.currentTrackId && !session.currentYoutubeId)) {
      return NextResponse.json({
        session: null,
        serverNowMs: Date.now(),
      });
    }

    let currentTrack: TrackItem | null = null;
    if (session.currentTrackId) {
      currentTrack = await prisma.track.findUnique({
        where: { id: session.currentTrackId },
      });
    }
    if (!currentTrack && session.currentYoutubeId) {
      currentTrack = await prisma.track.findUnique({
        where: { youtubeId: session.currentYoutubeId },
      });
    }

    const serverNowMs = Date.now();
    const posUpdatedMs = session.positionUpdatedAt.getTime();
    const elapsedSec = session.isPlaying
      ? Math.max(0, (serverNowMs - posUpdatedMs) / 1000)
      : 0;
    const rawPos = Math.max(0, session.positionSec + elapsedSec);
    const maxDur =
      session.durationSec > 0
        ? session.durationSec
        : currentTrack?.durationSec || 0;
    const effectivePositionSec =
      maxDur > 0 ? Math.min(maxDur, rawPos) : rawPos;

    return NextResponse.json({
      session: {
        currentTrack,
        queue: safeParseTracks(session.queueJson),
        history: safeParseTracks(session.historyJson),
        queueSourceName: session.queueSourceName,
        isPlaying: session.isPlaying,
        positionSec: effectivePositionSec,
        basePositionSec: session.positionSec,
        durationSec: maxDur,
        shuffle: session.shuffle,
        repeat:
          session.repeat === "all" || session.repeat === "one"
            ? session.repeat
            : "off",
        activeDeviceId: session.activeDeviceId,
        activeDeviceName: session.activeDeviceName,
        activePlatform: session.activePlatform,
        seq: session.seq,
        updatedAtMs: session.updatedAt.getTime(),
      },
      serverNowMs,
    });
  } catch (error) {
    console.error("GET /api/playback-state error:", error);
    return NextResponse.json(
      { error: "Erro ao carregar sessão de reprodução" },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      currentTrack?: TrackItem | null;
      queue?: TrackItem[];
      history?: TrackItem[];
      queueSourceName?: string;
      isPlaying?: boolean;
      positionSec?: number;
      durationSec?: number;
      shuffle?: boolean;
      repeat?: "off" | "all" | "one";
      deviceId?: string;
      deviceName?: string;
      platform?: string;
      seq?: number;
      reason?: string;
    };

    const existing = await prisma.playbackSession.findUnique({
      where: { id: SESSION_ID },
      select: { seq: true, activeDeviceId: true, updatedAt: true },
    });

    const isExplicitTransfer = body.reason === "device_transfer";
    const isRecentlyUpdated =
      existing?.updatedAt && Date.now() - existing.updatedAt.getTime() < 20_000;

    if (
      existing &&
      typeof body.seq === "number" &&
      body.seq < existing.seq &&
      !isExplicitTransfer &&
      (existing.activeDeviceId === body.deviceId || isRecentlyUpdated)
    ) {
      return NextResponse.json({
        ok: true,
        ignoredStale: true,
        serverNowMs: Date.now(),
      });
    }

    const track = body.currentTrack ?? null;
    const queueSlice = Array.isArray(body.queue) ? body.queue.slice(0, 150) : undefined;
    const historySlice = Array.isArray(body.history)
      ? body.history.slice(0, 25)
      : undefined;

    const now = new Date();
    const nextSeq =
      typeof body.seq === "number"
        ? body.seq
        : (existing?.seq ?? 0) + 1;

    const updated = await prisma.playbackSession.upsert({
      where: { id: SESSION_ID },
      update: {
        ...(track !== undefined
          ? {
              currentTrackId: track?.id ?? null,
              currentYoutubeId: track?.youtubeId ?? null,
            }
          : {}),
        ...(queueSlice !== undefined
          ? { queueJson: JSON.stringify(queueSlice) }
          : {}),
        ...(historySlice !== undefined
          ? { historyJson: JSON.stringify(historySlice) }
          : {}),
        ...(body.queueSourceName !== undefined
          ? { queueSourceName: body.queueSourceName }
          : {}),
        ...(typeof body.isPlaying === "boolean"
          ? { isPlaying: body.isPlaying }
          : {}),
        ...(typeof body.positionSec === "number"
          ? {
              positionSec: Math.max(0, body.positionSec),
              positionUpdatedAt: now,
            }
          : {}),
        ...(typeof body.durationSec === "number"
          ? { durationSec: Math.max(0, body.durationSec) }
          : {}),
        ...(typeof body.shuffle === "boolean" ? { shuffle: body.shuffle } : {}),
        ...(body.repeat !== undefined ? { repeat: body.repeat } : {}),
        ...(body.deviceId !== undefined
          ? { activeDeviceId: body.deviceId }
          : {}),
        ...(body.deviceName !== undefined
          ? { activeDeviceName: body.deviceName }
          : {}),
        ...(body.platform !== undefined
          ? { activePlatform: body.platform }
          : {}),
        seq: nextSeq,
      },
      create: {
        id: SESSION_ID,
        currentTrackId: track?.id ?? null,
        currentYoutubeId: track?.youtubeId ?? null,
        queueJson: JSON.stringify(queueSlice ?? []),
        historyJson: JSON.stringify(historySlice ?? []),
        queueSourceName: body.queueSourceName ?? "Catálogo",
        isPlaying: Boolean(body.isPlaying),
        positionSec: Math.max(0, Number(body.positionSec) || 0),
        durationSec: Math.max(0, Number(body.durationSec) || track?.durationSec || 0),
        shuffle: Boolean(body.shuffle),
        repeat: body.repeat ?? "off",
        activeDeviceId: body.deviceId ?? null,
        activeDeviceName: body.deviceName ?? null,
        activePlatform: body.platform ?? null,
        seq: nextSeq,
        positionUpdatedAt: now,
      },
    });

    return NextResponse.json({
      ok: true,
      seq: updated.seq,
      serverNowMs: Date.now(),
    });
  } catch (error) {
    console.error("PUT /api/playback-state error:", error);
    return NextResponse.json(
      { error: "Erro ao salvar sessão de reprodução" },
      { status: 500 }
    );
  }
}
