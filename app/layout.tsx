import type { ReactNode } from "react";
import "./globals.css";

export const metadata = {
  title: "לוח דירות",
  description: "לוח מחקר משותף לדירות להשכרה",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="he" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
