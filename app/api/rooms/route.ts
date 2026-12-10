import { createRoom } from "@/lib/rooms";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { name?: string } | null;
  const name = (body?.name ?? "").trim().slice(0, 20);
  if (!name) {
    return Response.json({ error: "Enter your name" }, { status: 400 });
  }
  const { code, playerId } = createRoom(name);
  return Response.json({ code, playerId });
}
