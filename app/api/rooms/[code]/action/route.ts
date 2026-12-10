import { handleRoomAction, type RoomRequest } from "@/lib/rooms";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code } = await params;
  const body = (await request.json().catch(() => null)) as
    | ({ playerId?: string } & RoomRequest)
    | null;
  if (!body?.playerId) {
    return Response.json({ error: "Missing player" }, { status: 400 });
  }
  const { playerId, ...rest } = body;
  const result = await handleRoomAction(code, playerId, rest as RoomRequest);
  return Response.json(result, { status: result.ok ? 200 : 400 });
}
