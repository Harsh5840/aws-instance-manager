import { NextResponse } from "next/server";
import { stopInstance } from "@/lib/aws";

export async function POST(
  _req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const result = await stopInstance(params.id);
    return NextResponse.json({ success: true, result });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error(`[POST /api/instances/${params.id}/stop]`, message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
