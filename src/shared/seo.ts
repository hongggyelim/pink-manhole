import type { Metadata } from "next";
import { Route } from "./routes";

/** Site title (browser tab, share cards). The Korean service name in page copy stays "분홍 맨홀". */
export const SITE_NAME = "find pink manhole";
/** Home / default title: the site name plus the Korean search terms people actually type. */
export const SITE_TITLE = `${SITE_NAME} — 분홍 맨홀·핑크 맨홀 시민 제보 지도`;
export const SITE_DESCRIPTION =
  "분홍 맨홀(핑크 맨홀)을 발견하면 사진과 위치로 제보해 주세요. 시민 제보로 전국의 분홍색 콘크리트 맨홀 지도를 만들어 공공 안전을 지킵니다.";

/**
 * Search terms for the `keywords` meta tag (Naver and Daum still read it; Google ignores it).
 * Spelling variants without a space are deliberate here: people search both ways. Not user-facing copy.
 */
export const SITE_KEYWORDS = [
  "분홍 맨홀", "분홍맨홀", "핑크 맨홀", "핑크맨홀", "분홍색 맨홀", "핑크색 맨홀", "조화 맨홀", "콘크리트 맨홀",
  "맨홀 뚜껑", "맨홀 사고", "맨홀 추락", "맨홀 신고", "공공안전", "공공 안전", "보행 안전", "생활 안전",
  "시민 제보", "시민제보", "안전 제보", "안전신문고", "pink manhole", "find pink manhole",
  "분홍 맨홀 제보", "핑크 맨홀 제보", "맨홀 제보", "맨홀 안전 신고",
];

/**
 * Absolute site origin, used as `metadataBase` so og:image / og:url become absolute URLs
 * (KakaoTalk, Slack etc. ignore relative ones), and for share links. Order: explicit env → Vercel
 * production domain (set automatically on Vercel) → the production URL. Never localhost: links
 * shared or sent from a local dev server must still open the real site.
 */
export const PRODUCTION_SITE_URL = "https://pink-manhole.vercel.app";

export function siteUrl() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return PRODUCTION_SITE_URL;
}

/**
 * 1200×630 share card. Regenerate with `node --experimental-strip-types scripts/og/generate.mjs`.
 * Bump `v` whenever the image changes: KakaoTalk/Slack/Facebook cache previews by image URL.
 */
export const OG_IMAGE_VERSION = 5;
export const DEFAULT_OG_IMAGE = {
  url: `/og/default.png?v=${OG_IMAGE_VERSION}`,
  width: 1200,
  height: 630,
  alt: "분홍색 맨홀 뚜껑과 \"분홍색 맨홀을 발견하셨나요?\" 문구 — 분홍 맨홀 제보 서비스",
};

type OgImage = { url: string; width?: number; height?: number; alt?: string };

/**
 * Page metadata with a complete Open Graph / Twitter card. Next.js REPLACES (not merges)
 * `openGraph` between segments, so every page must pass all of it — use this helper
 * instead of setting `openGraph` by hand.
 */
export function pageMetadata({
  title,
  description = SITE_DESCRIPTION,
  path,
  images = [DEFAULT_OG_IMAGE],
}: {
  /** Page title without the site name (the layout template adds " · find pink manhole"). Omit for the site default. */
  title?: string;
  description?: string;
  path: string;
  images?: OgImage[];
}): Metadata {
  const fullTitle = title ? `${title} · ${SITE_NAME}` : SITE_TITLE;
  return {
    ...(title ? { title } : {}),
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale: "ko_KR",
      url: path,
      title: fullTitle,
      description,
      images,
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: images.map((i) => i.url),
    },
  };
}

/** Google Search Console ownership token for pink-manhole.vercel.app. */
const GOOGLE_SITE_VERIFICATION = "kbuZVSkHeP_7taf8zmoRwmFRSvQHsq3Pyt4c7XrxCk8";
/** Naver Search Advisor ownership token for pink-manhole.vercel.app. */
const NAVER_SITE_VERIFICATION = "57063a857384f68c56408a8d96f934109ac136e2";

/** Root defaults (layout). */
export function rootMetadata(): Metadata {
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: SITE_TITLE, template: `%s · ${SITE_NAME}` },
    applicationName: SITE_NAME,
    keywords: SITE_KEYWORDS,
    category: "public safety",
    robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } },
    // Search Console / Naver Search Advisor ownership tags. They are public by design (served in the HTML),
    // so they are kept here; the env vars still override them.
    verification: {
      google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || GOOGLE_SITE_VERIFICATION,
      other: { "naver-site-verification": process.env.NEXT_PUBLIC_NAVER_SITE_VERIFICATION || NAVER_SITE_VERIFICATION },
    },
    ...pageMetadata({ path: Route.Landing }),
  };
}

/** schema.org FAQPage, so search results can show the questions and answers. */
export function faqJsonLd(items: { q: string; a: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map(({ q, a }) => ({
      "@type": "Question",
      name: q,
      acceptedAnswer: { "@type": "Answer", text: a },
    })),
  };
}

/** Serialized for a <script type="application/ld+json"> (escapes "<" so text can't close the tag). */
export const jsonLdHtml = (data: object) => JSON.stringify(data).replace(/</g, "\\u003c");

/** schema.org WebSite for the landing page, so search engines know the Korean names too. */
export function websiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    alternateName: ["분홍 맨홀", "핑크 맨홀", "Pink Manhole"],
    url: siteUrl(),
    description: SITE_DESCRIPTION,
    inLanguage: "ko-KR",
    keywords: SITE_KEYWORDS.join(", "),
  };
}
