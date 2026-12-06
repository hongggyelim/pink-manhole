"use client";

import { Check, Download, Loader2 } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { downloadZip } from "@/lib/zip-download";
import { MAX_DOWNLOAD_REPORTS } from "@/shared/download";
import { ApiRoute, withQuery } from "@/shared/routes";
import type { PublicReport } from "@/shared/types";
import { ReportListItem, ReportListItemContent } from "./report-list-item";
import { selection, useSelection } from "./selection-store";

/**
 * Home report list with a selection mode: "선택" shows checkboxes and a download bar above the
 * bottom nav. The selection lives in `selection-store`, so it survives region changes and visits
 * to a report page; it is cleared once the download is done.
 */
export function SelectableReportList({ reports, label }: { reports: PublicReport[]; label: string }) {
  const { selecting, nos } = useSelection();
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function toggle(no: string) {
    setNotice(selection.toggle(no) ? null : `최대 ${MAX_DOWNLOAD_REPORTS}건까지 선택할 수 있어요.`);
  }

  // "전체 선택" covers the reports listed now (the current region); others stay as they are.
  const visible = reports.map((r) => r.report_no);
  const allVisibleSelected = visible.length > 0 && visible.every((no) => nos.includes(no));
  function toggleAll() {
    if (allVisibleSelected) {
      selection.removeAll(visible);
      setNotice(null);
    } else {
      setNotice(selection.addAll(visible) ? null : `최대 ${MAX_DOWNLOAD_REPORTS}건까지만 선택했어요.`);
    }
  }

  function exit() {
    setNotice(null);
    selection.end();
  }

  async function download() {
    if (!nos.length || busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const { failed } = await downloadZip(withQuery(ApiRoute.ReportsExport, { nos: nos.join(",") }));
      selection.end();
      if (failed) setNotice(`사진 ${failed}장은 받지 못했어요.`);
    } catch (e) {
      setNotice((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="px-4">
      <div className="flex min-h-9 items-center justify-between pb-1">
        {selecting ? (
          <button
            type="button"
            role="checkbox"
            aria-checked={allVisibleSelected}
            onClick={toggleAll}
            className="flex items-center gap-2 py-1.5 text-sm font-medium"
          >
            <CheckCircle checked={allVisibleSelected} />
            전체 선택 <span className="text-xs font-normal text-muted-foreground">({visible.length}건)</span>
          </button>
        ) : (
          <p className="text-xs text-muted-foreground">{label}</p>
        )}
        <button
          type="button"
          onClick={selecting ? exit : selection.start}
          className="rounded-lg px-2 py-1.5 text-sm font-medium text-primary"
        >
          {selecting ? "취소" : "선택"}
        </button>
      </div>

      <div className="divide-y">
        {reports.map((r) =>
          selecting ? (
            <SelectableRow key={r.id} report={r} checked={nos.includes(r.report_no)} onToggle={() => toggle(r.report_no)} />
          ) : (
            <ReportListItem key={r.id} report={r} />
          ),
        )}
      </div>

      {!selecting && notice && <p className="py-3 text-center text-sm text-muted-foreground">{notice}</p>}

      {selecting && (
        <>
          {/* Keeps the last rows reachable above the fixed bar. */}
          <div className="h-24" aria-hidden />
          <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-[480px] border-t bg-white px-4 py-3 shadow-[0_-4px_12px_rgba(0,0,0,0.06)]">
            {notice && <p className="mb-2 text-xs text-destructive">{notice}</p>}
            <div className="flex items-center gap-2">
              <p className="flex-1 text-sm">
                <b className="text-primary">{nos.length}</b>건 선택
                <span className="text-muted-foreground"> · 최대 {MAX_DOWNLOAD_REPORTS}건</span>
              </p>
              <button
                type="button"
                onClick={() => {
                  setNotice(null);
                  selection.clear();
                }}
                disabled={!nos.length || busy}
                className="h-10 rounded-lg border px-3 text-sm text-muted-foreground disabled:opacity-40"
              >
                선택 해제
              </button>
              <button
                type="button"
                onClick={download}
                disabled={!nos.length || busy}
                className="flex h-10 items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-semibold text-white disabled:opacity-40"
              >
                {busy ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
                {busy ? "준비 중…" : "다운로드"}
              </button>
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">엑셀 파일과 승인된 사진을 zip으로 받아요.</p>
          </div>
        </>
      )}
    </section>
  );
}

function SelectableRow({ report, checked, onToggle }: { report: PublicReport; checked: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={onToggle}
      className="flex w-full items-center gap-3 py-3 text-left"
    >
      <CheckCircle checked={checked} />
      <ReportListItemContent report={report} />
    </button>
  );
}

function CheckCircle({ checked }: { checked: boolean }) {
  return (
    <span
      className={cn(
        "flex size-6 shrink-0 items-center justify-center rounded-full border-2",
        checked ? "border-primary bg-primary text-white" : "border-neutral-300 bg-white",
      )}
      aria-hidden
    >
      {checked && <Check className="size-4" strokeWidth={3} />}
    </span>
  );
}
