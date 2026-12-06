/**
 * Zip downloads are built in the browser: the server only returns this manifest (text, a small
 * base64 file such as the .xlsx, and photo URLs), and the browser fetches the photos and zips them.
 * This keeps every response far below Vercel's 4.5MB function response limit.
 */
export type DownloadEntry = { path: string } & ({ text: string } | { base64: string } | { url: string });
export type DownloadManifest = { zipName: string; entries: DownloadEntry[] };

/** Most reports one public download may include (selection mode cap). */
export const MAX_DOWNLOAD_REPORTS = 50;

/** Photo file name inside a zip, e.g. "PM-261103-7K3Q_사진1.jpg". */
export const photoFileName = (reportNo: string, i: number) => `${reportNo}_사진${i + 1}.jpg`;

/** Characters that break file names on Windows/macOS. */
export const safeFileName = (s: string) => s.replace(/[\\/:*?"<>|\n\r\t]/g, " ").replace(/\s+/g, " ").trim();

/** "20261206" in KST, for file names. */
export const kstDateStamp = (d = new Date()) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" })
    .format(d)
    .replaceAll("-", "");
