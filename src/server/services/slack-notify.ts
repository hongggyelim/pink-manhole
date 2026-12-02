import "server-only";
import { siteUrl } from "@/shared/seo";
import { routes } from "@/shared/routes";

/**
 * New-report alerts to a Slack channel through an Incoming Webhook (`SLACK_WEBHOOK_URL`, server only).
 * Slack → Your apps → Create app → Incoming Webhooks → Add New Webhook to Workspace → pick a channel.
 * The URL never expires and needs no token refresh; treat it like a password (anyone with it can post).
 * Photos are not attached: pending photos live in the private bucket, so the message links to the
 * admin report page instead.
 */

export type NewReportAlert = { id: string; reportNo: string; address: string | null; memo?: string | null };

/** Slack mrkdwn treats &, < and > as control characters. */
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Never throws: an alert failure must not affect the submission. */
export async function notifyNewReport(report: NewReportAlert) {
  const webhook = process.env.SLACK_WEBHOOK_URL;
  if (!webhook) return; // alerts off
  try {
    const address = report.address ?? "주소 없음";
    const memo = report.memo?.trim();
    const lines = [
      "*[분홍 맨홀] 새 제보가 등록되었습니다.*",
      `*제보번호* ${esc(report.reportNo)}`,
      `*위치* ${esc(address)}`,
      ...(memo ? [`*메모* ${esc(memo)}`] : []),
      `<${siteUrl()}${routes.adminReport(report.id)}|관리자에서 보기>`,
    ];
    const res = await fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: `새 제보 ${report.reportNo} (${address})`, // push notification / fallback text
        blocks: [{ type: "section", text: { type: "mrkdwn", text: lines.join("\n") } }],
        unfurl_links: false,
      }),
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`Slack webhook ${res.status}: ${await res.text()}`);
  } catch (e) {
    console.error("[slack-notify] new report alert failed", e);
  }
}
