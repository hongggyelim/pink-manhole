"use client";

import { ChevronLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";

/** `titleAs="p"` when the page has its own, more specific <h1> (e.g. the report address). */
export function PageHeader({
  title,
  backHref,
  right,
  titleAs: Title = "h1",
}: {
  title: string;
  backHref?: string;
  right?: ReactNode;
  titleAs?: "h1" | "p";
}) {
  const router = useRouter();
  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-1 bg-white/95 px-2 backdrop-blur">
      <button
        aria-label="뒤로 가기"
        className="rounded-full p-2 hover:bg-muted"
        onClick={() => (backHref ? router.push(backHref) : router.back())}
      >
        <ChevronLeft className="size-6" />
      </button>
      <Title className="flex-1 text-lg font-bold">{title}</Title>
      {right}
    </header>
  );
}
