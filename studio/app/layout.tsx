import type { Metadata } from "next";
import "../../src/editor.css";
import "./studio.css";

export const metadata: Metadata = {
  title: "Site Editor",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
