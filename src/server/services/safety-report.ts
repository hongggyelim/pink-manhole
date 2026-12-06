import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { siteUrl } from "@/shared/seo";
import { routes } from "@/shared/routes";
import { kstDateStamp, photoFileName, safeFileName, type DownloadEntry, type DownloadManifest } from "@/shared/download";
import { PHOTO_BUCKET, UPLOAD_BUCKET } from "@/shared/constants";
import { photoUrl } from "@/shared/photo";
import type { AdminReport } from "@/shared/types";
import { desiredBuckets } from "./photo-files";

/**
 * 안전신문고 report kit, zipped in the browser from a DownloadManifest: ready-to-paste text (one .txt per 동, reports in the same
 * 동 separated by a line) plus every photo of each report (승인, 비공개 and 검토 대기).
 * The admin files the report by hand; nothing here changes report status.
 */

const SERVICE_INTRO = [
  "시민들이 발견한 분홍색 콘크리트 맨홀의 위치와 사진을 제보하여 데이터를 모으기 위해 분홍 맨홀(find pink manhole) 사이트를 만들었습니다.",
  "위험한 맨홀 교체에 도움이 되었으면 좋겠습니다.",
];

const kstLong = (iso: string) =>
  new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", dateStyle: "long", timeStyle: "short" }).format(new Date(iso));

/** Address up to the 동/읍/면/가 token of the jibun address, e.g. "서울특별시 마포구 서교동". */
export function areaUpToDong(r: Pick<AdminReport, "address" | "sido" | "sigungu">) {
  const tokens = (r.address ?? "").split(/\s+/).filter(Boolean);
  const i = tokens.findIndex((t, idx) => idx > 0 && /(동|읍|면|가)$/.test(t) && !/^\d/.test(t));
  if (i > 0) return tokens.slice(0, i + 1).join(" ");
  return [r.sido, r.sigungu].filter(Boolean).join(" ");
}

/**
 * File name (no extension) for the reports of one 동: "[안전신문고 신고] PM-261103-7K3Q 서울특별시 마포구 서교동"
 * for one report, "[안전신문고 신고] 서울특별시 마포구 서교동 3건" for several.
 */
export function safetyReportName(area: string, reports: Pick<AdminReport, "report_no">[]) {
  return safeFileName(
    reports.length === 1 ? `[안전신문고 신고] ${reports[0].report_no} ${area}` : `[안전신문고 신고] ${area} ${reports.length}건`,
  );
}

const SEPARATOR = "━".repeat(36);

export function safetyReportText(r: AdminReport) {
  const road = r.road_address;
  const jibun = r.address;
  const place = road ?? jibun ?? "주소 없음";
  const visible = !r.is_hidden && !r.deleted_at;

  const lines = [
    "■ 제목",
    `분홍색 콘크리트 맨홀 덮개 점검 요청 (${place})`,
    "",
    "■ 발생 위치",
    ...(road ? [`도로명 주소: ${road}`] : []),
    ...(jibun ? [`지번 주소: ${jibun}`] : []),
    ...(!road && !jibun ? ["주소 없음"] : []),
    `좌표: ${r.lat.toFixed(6)}, ${r.lng.toFixed(6)}`,
    "",
    "■ 신고 내용",
    "위 위치에 분홍색 콘크리트 재질의 맨홀 덮개가 설치되어 있습니다.",
    "콘크리트 덮개는 일반 주철 덮개보다 하중에 약해, 균열이나 파손이 생기면 덮개가 깨져 추락 사고로 이어질 수 있습니다.",
    "현장 점검 후 필요하면 안전한 덮개로 교체해 주시기 바랍니다.",
    "현장 사진을 첨부합니다. (시민 제보 사진)",
    ...(r.memo?.trim() ? ["", `시민 메모: ${r.memo.trim().replace(/\s*\n\s*/g, " ")}`] : []),
    "",
    "■ 참고",
    ...SERVICE_INTRO,
    "",
    `제보 일시: ${kstLong(r.created_at)}`,
    ...(visible ? [`제보 페이지: ${siteUrl()}${routes.reportDetail(r.report_no)}`] : []),
    "감사합니다.",
    "",
  ];
  return lines.join("\n");
}

/** Signed URLs live long enough for the browser to fetch every photo of a large selection. */
const SIGNED_URL_SECONDS = 10 * 60;

/** URL of every photo (full size): public URL if the file is in the public bucket, else a signed URL (admin session). */
async function photoEntries(db: SupabaseClient, reports: AdminReport[]) {
  const items = reports.flatMap((r) => {
    const visible = !r.is_hidden && !r.deleted_at;
    return r.report_photos.map((p, i) => ({
      name: photoFileName(r.report_no, i),
      path: p.storage_path,
      reportId: r.id,
      isPublic: desiredBuckets(p.moderation_status, visible).full === PHOTO_BUCKET,
    }));
  });
  const privatePaths = items.filter((x) => !x.isPublic).map((x) => x.path);
  const signed = new Map<string, string>();
  if (privatePaths.length) {
    const { data, error } = await db.storage.from(UPLOAD_BUCKET).createSignedUrls(privatePaths, SIGNED_URL_SECONDS);
    if (error) throw error;
    for (const d of data) if (d.signedUrl && d.path) signed.set(d.path, d.signedUrl);
  }
  return items.map((x) => ({ ...x, url: x.isPublic ? photoUrl(x.path) : signed.get(x.path) ?? "" }));
}

/**
 * Reports are grouped by 동: each group is one .txt (reports separated by a line) plus the
 * photos of its reports. One group → its files at the zip root; several → one folder per group.
 */
export async function buildSafetyReportManifest(db: SupabaseClient, reports: AdminReport[]): Promise<DownloadManifest> {
  const groups = new Map<string, AdminReport[]>();
  for (const r of reports) {
    const area = areaUpToDong(r);
    groups.set(area, [...(groups.get(area) ?? []), r]);
  }
  const photos = await photoEntries(db, reports);

  const entries: DownloadEntry[] = [];
  for (const [area, group] of groups) {
    const name = safetyReportName(area, group);
    const dir = groups.size === 1 ? "" : `${name}/`;
    entries.push({ path: `${dir}${name}.txt`, text: group.map(safetyReportText).join(`\n${SEPARATOR}\n\n`) });
    const ids = new Set(group.map((r) => r.id));
    for (const p of photos) if (ids.has(p.reportId) && p.url) entries.push({ path: `${dir}${p.name}`, url: p.url });
  }

  const [[area, group]] = groups;
  const zipName = groups.size === 1 ? safetyReportName(area, group) : `[안전신문고 신고] ${reports.length}건 ${kstDateStamp()}`;
  return { zipName: `${zipName}.zip`, entries };
}
