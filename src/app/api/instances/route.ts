import { NextResponse } from "next/server";
import { listInstances } from "@/lib/aws";

export async function GET() {
  try {
    const instances = await listInstances();
    return NextResponse.json({ instances });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("[GET /api/instances]", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
