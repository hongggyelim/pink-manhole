import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { hitRateLimit } from "@/server/services/abuse";
import { buildPublicReportsWorkbook } from "@/server/services/export";
import { getPublicReportsByNos } from "@/server/services/reports";
import { kstDateStamp, MAX_DOWNLOAD_REPORTS, photoFileName, safeFileName, type DownloadManifest } from "@/shared/download";
import { photoUrl } from "@/shared/photo";
import { siteUrl } from "@/shared/seo";

const nosSchema = z.array(z.string().regex(/^PM-[0-9A-Z-]{4,20}$/)).min(1).max(MAX_DOWNLOAD_REPORTS);

/**
 * GET /api/reports/export?nos=PM-…,PM-… → DownloadManifest: the .xlsx (base64) plus the public URL
 * of every approved photo. The browser downloads the photos and builds the zip.
 * Reads use the publishable key, so RLS drops hidden/deleted reports; only approved photos are
 * listed, and those are the only files the public bucket holds anyway.
 */
export async function GET(req: NextRequest) {
  const parsed = nosSchema.safeParse([...new Set((req.nextUrl.searchParams.get("nos") ?? "").split(",").filter(Boolean))]);
  if (!parsed.success) {
    return NextResponse.json({ error: `제보를 1~${MAX_DOWNLOAD_REPORTS}건 선택해 주세요.` }, { status: 400 });
  }
  if (await hitRateLimit("export", req.headers)) {
    return NextResponse.json({ error: "다운로드 요청이 너무 많아요. 잠시 후 다시 시도해 주세요." }, { status: 429 });
  }

  const reports = await getPublicReportsByNos(parsed.data);
  if (!reports.length) return NextResponse.json({ error: "공개된 제보를 찾을 수 없어요." }, { status: 404 });

  const xlsx = await buildPublicReportsWorkbook(reports, { siteUrl: siteUrl() });
  const base =
    reports.length === 1 ? `분홍 맨홀 제보 ${reports[0].report_no}` : `분홍 맨홀 제보 ${reports.length}건 ${kstDateStamp()}`;
  const manifest: DownloadManifest = {
    zipName: `${safeFileName(base)}.zip`,
    entries: [
      { path: `${safeFileName(base)}.xlsx`, base64: xlsx.toString("base64") },
      ...reports.flatMap((r) =>
        r.report_photos
          .filter((p) => p.moderation_status === "approved")
          .map((p, i) => ({ path: photoFileName(r.report_no, i), url: photoUrl(p.storage_path) })),
      ),
    ],
  };
  return NextResponse.json(manifest, { headers: { "Cache-Control": "private, no-store" } });
}
