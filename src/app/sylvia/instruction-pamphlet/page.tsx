import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { Pamphlet } from "@/components/events/sylvia/instruction-pamphlet/Pamphlet";
import { COLORS } from "@/lib/constants/colors";
import { hand } from "@/lib/fonts";
import { loadPamphlet } from "@/lib/site-data";

const SLUG = "sylvia/instruction-pamphlet";

export function generateMetadata(): Metadata {
  return {
    title: loadPamphlet(SLUG)?.title ?? "Instruction pamphlet",
    // Personal: reachable by link, kept out of search results.
    robots: { index: false, follow: false },
  };
}

export const viewport: Viewport = {
  themeColor: COLORS.letterTheme,
};

export default function InstructionPamphletPage() {
  const pamphlet = loadPamphlet(SLUG);
  if (!pamphlet) notFound();
  return (
    <div className={hand.variable}>
      <Pamphlet pamphlet={pamphlet} />
    </div>
  );
}
