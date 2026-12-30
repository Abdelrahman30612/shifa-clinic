import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "شفاء | Shifa — احجز موعدك مع الدكتور",
  description: "منصة حجز مواعيد عيادات: دور على دكتور بالتخصص والمدينة، اختار اليوم والساعة، واحجز في دقيقة.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
