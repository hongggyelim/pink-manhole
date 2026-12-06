"use client";

import { Download, Loader2 } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { downloadZip, saveBlob } from "@/lib/zip-download";
import { ApiRoute, withQuery } from "@/shared/routes";

/** Same zip as the home selection download (public .xlsx + approved photos), for one report. */
export function ReportDownloadButton({ reportNo }: { reportNo: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setError(null);
    try {
      const { failed } = await downloadZip(withQuery(ApiRoute.ReportsExport, { nos: reportNo }));
      if (failed) setError(`사진 ${failed}장은 받지 못했어요.`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={run}
        disabled={busy}
        className="flex h-12 w-full items-center justify-center gap-1.5 rounded-lg border font-semibold disabled:opacity-50"
      >
        {busy ? <Loader2 className="size-5 animate-spin" /> : <Download className="size-5" />}
        {busy ? "파일 준비 중…" : "엑셀·사진 다운로드"}
      </button>
      {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
    </div>
  );
}

/**
 * Always-visible save button for one approved photo (no hover). Phones get the share sheet
 * ("이미지 저장" puts it in the photo library); elsewhere, or if sharing isn't possible, the file
 * is saved directly. A plain <a download> doesn't work here: the photo is on another origin.
 */
export function PhotoSaveButton({ url, fileName, className }: { url: string; fileName: string; className?: string }) {
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    try {
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const blob = await res.blob();
      const file = new File([blob], fileName, { type: blob.type || "image/jpeg" });
      const touch = window.matchMedia("(pointer: coarse)").matches;
      if (touch && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file] });
          return;
        } catch (e) {
          if ((e as DOMException).name === "AbortError") return; // user closed the sheet
          // NotAllowedError etc. (e.g. activation expired while fetching) → plain download
        }
      }
      saveBlob(blob, fileName);
    } catch {
      // Last resort: Supabase serves it as an attachment with ?download=
      const a = document.createElement("a");
      a.href = `${url}?download=${encodeURIComponent(fileName)}`;
      a.click();
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={save}
      disabled={busy}
      aria-label={`사진 저장 (${fileName})`}
      className={cn("flex size-9 items-center justify-center rounded-full bg-black/55 text-white", className)}
    >
      {busy ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
    </button>
  );
}
