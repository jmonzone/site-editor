"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Shown while a site's dev server starts; checks again every second. The editor's ?page and ?mode are kept, so a
 * refresh still opens where it was; ?restart isn't, or every check would start the server again.
 */
export function Starting({ id, url }: { id: string; url: string }) {
  const router = useRouter();
  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    query.delete("restart");
    const target = `/${id}${query.size > 0 ? `?${query}` : ""}`;
    const timer = setInterval(() => router.replace(target), 1000);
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
