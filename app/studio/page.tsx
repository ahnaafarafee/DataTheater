import type { Metadata } from "next";
import { Suspense } from "react";
import Studio from "@/components/studio/Studio";

export const metadata: Metadata = { title: "Studio · DataTheater" };

export default function StudioPage() {
  return (
    <Suspense fallback={<main className="studio-message">Opening the studio…</main>}>
      <Studio />
    </Suspense>
  );
}
