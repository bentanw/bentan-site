import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { Letter } from "@/components/events/sylvia/girlfriend/Letter";
import { COLORS } from "@/lib/constants/colors";
import { hand } from "@/lib/fonts";
import { loadEventLetter } from "@/lib/site-data";

const SLUG = "sylvia/girlfriend";

export function generateMetadata(): Metadata {
  return {
    title: loadEventLetter(SLUG)?.title ?? "A letter",
    // A personal letter: reachable by link, kept out of search results.
    robots: { index: false, follow: false },
  };
}

export const viewport: Viewport = {
  themeColor: COLORS.letterTheme,
};

export default function SylviaGirlfriendPage() {
  const letter = loadEventLetter(SLUG);
  if (!letter) notFound();
  return (
    <div className={hand.variable}>
      <Letter letter={letter} />
    </div>
  );
}
