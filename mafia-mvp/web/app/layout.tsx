import "./globals.css";
import type { ReactNode } from "react";

export const metadata = {
  title: "Mafia Quiz",
  description: "Mobile Mafia MVP"
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
