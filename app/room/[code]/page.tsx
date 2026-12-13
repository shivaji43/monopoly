import { Suspense } from "react";
import RoomClient from "./RoomClient";

async function RoomLoader({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <RoomClient key={code.toLowerCase()} code={code.toLowerCase()} />;
}

export default function RoomPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="grid min-h-screen place-items-center bg-slate-950 p-4 text-slate-300">
          Loading room…
        </div>
      }
    >
      <RoomLoader params={params} />
    </Suspense>
  );
}
