import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const track = await prisma.track.findUnique({ where: { id } });
    if (!track) {
      return NextResponse.json({ error: "Track não encontrada" }, { status: 404 });
    }
    const updated = await prisma.track.update({
      where: { id },
      data: { isLiked: !track.isLiked },
    });
    return NextResponse.json({ track: updated });
  } catch (error) {
    console.error("Like toggle error:", error);
    return NextResponse.json({ error: "Erro ao curtir" }, { status: 500 });
  }
}
