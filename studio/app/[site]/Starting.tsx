"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Shown while a site's dev server starts; checks again every second. */
export function Starting({ id, url }: { id: string; url: string }) {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => router.replace(`/${id}`), 1000);
    return () => clearInterval(timer);
  }, [id, router]);

  return (
    <main className="se-page st-page">
      <p className="se-eyebrow">Site Editor</p>
      <h1 className="st-title">Starting {id}…</h1>
      <p className="st-note" role="status">
        Running <code>npm run dev</code> in its folder. The editor opens once {url} answers.
      </p>
    </main>
  );
}
