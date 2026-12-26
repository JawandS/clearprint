import { NextResponse } from "next/server";
import {
  getStateCountiesMapPayload,
  getUSMapPayload,
  getWorldMapPayload,
} from "@/lib/geo-server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const scope = searchParams.get("scope") || "us";

  if (scope === "world") {
    return NextResponse.json(getWorldMapPayload(), {
      headers: { "Cache-Control": "public, max-age=86400" },
    });
  }

  if (scope === "state") {
    const stateFips = searchParams.get("stateFips") || "";
    const payload = getStateCountiesMapPayload(stateFips);
    if (!payload) {
      return NextResponse.json(
        { error: "Unknown state FIPS code." },
        { status: 404 }
      );
    }
    return NextResponse.json(payload, {
      headers: { "Cache-Control": "public, max-age=86400" },
    });
  }

  return NextResponse.json(getUSMapPayload(), {
    headers: { "Cache-Control": "public, max-age=86400" },
  });
}
