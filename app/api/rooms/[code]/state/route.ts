import { getSnapshot } from "@/lib/rooms";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code } = await params;
  const snapshot = getSnapshot(code);
  if (!snapshot) {
    return Response.json({ error: "Room not found" }, { status: 404 });
  }
  return Response.json(snapshot);
}
