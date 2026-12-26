import { NextResponse } from "next/server";
import { resolveRegionById, searchAllRegions } from "@/lib/geo-server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");

  if (id) {
    const region = resolveRegionById(id);
    if (!region) {
      return NextResponse.json({ error: "Region not found." }, { status: 404 });
    }
    return NextResponse.json(region, {
      headers: { "Cache-Control": "public, max-age=3600" },
    });
  }

  const q = searchParams.get("q") ?? "";
  const results = searchAllRegions(q, 16);
  return NextResponse.json(
    { results },
    { headers: { "Cache-Control": "public, max-age=300" } }
  );
}
