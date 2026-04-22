import { NextResponse } from "next/server";
import { getInstanceStatus } from "@/lib/aws";

export async function GET(
  _req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const status = await getInstanceStatus(params.id);
    return NextResponse.json({ status });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
