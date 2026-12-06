import { strToU8, zipSync, type Zippable } from "fflate";
import type { DownloadEntry, DownloadManifest } from "@/shared/download";

/** Parallel photo fetches: enough to be quick on mobile without hogging the connection. */
const CONCURRENCY = 4;

async function entryBytes(e: DownloadEntry): Promise<Uint8Array> {
  if ("text" in e) return strToU8(e.text);
  if ("base64" in e) return Uint8Array.from(atob(e.base64), (c) => c.charCodeAt(0));
  const res = await fetch(e.url, { cache: "no-store" });
  if (!res.ok) throw new Error(`photo ${res.status}`);
  return new Uint8Array(await res.arrayBuffer());
}

/** Puts "a/b/c.jpg" into nested folders of a Zippable tree. */
function put(tree: Zippable, path: string, bytes: Uint8Array) {
  const parts = path.split("/");
  let dir = tree;
  for (const p of parts.slice(0, -1)) dir = (dir[p] ??= {}) as Zippable;
  // Photos and .xlsx are already compressed: store them as-is.
  dir[parts.at(-1)!] = /\.(jpe?g|png|webp|xlsx)$/i.test(path) ? [bytes, { level: 0 }] : bytes;
}

export function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/**
 * Fetches a DownloadManifest from `manifestUrl`, downloads its photos in the browser, zips
 * everything and saves it. Throws an Error with a user-facing (Korean) message on failure.
 */
export async function downloadZip(manifestUrl: string) {
  const res = await fetch(manifestUrl, { cache: "no-store" });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error ?? "파일을 준비하지 못했어요.");
  const manifest = data as DownloadManifest;

  const tree: Zippable = {};
  const queue = [...manifest.entries];
  let failed = 0;
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      for (let e = queue.shift(); e; e = queue.shift()) {
        try {
          put(tree, e.path, await entryBytes(e));
        } catch {
          failed++;
        }
      }
    }),
  );
  if (failed === manifest.entries.length) throw new Error("파일을 내려받지 못했어요. 네트워크를 확인해 주세요.");

  saveBlob(new Blob([zipSync(tree) as BlobPart], { type: "application/zip" }), manifest.zipName);
  return { failed };
}
