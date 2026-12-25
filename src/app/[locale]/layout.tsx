import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Providers } from "@/components/providers";
import { InstallApp } from "@/components/install-app";
import "../globals.css";
export const metadata: Metadata = {
  title: "Report Desk | گزارش‌یار",
  description: "Academic attendance and weekly reporting workspace",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/app-icon-192.png", apple: "/app-icon-180.png" },
  appleWebApp: { capable: true, title: "گزارش‌یار" },
};
export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (locale !== "fa" && locale !== "en") notFound();
  return (
    <html
      lang={locale}
      dir={locale === "fa" ? "rtl" : "ltr"}
      suppressHydrationWarning
    >
      <body>
        <Providers locale={locale}>
          {children}
          <InstallApp />
        </Providers>
      </body>
    </html>
  );
}
