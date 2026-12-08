import type { Metadata } from "next";
import { Space_Mono, Syne } from "next/font/google";
import { ThemeProvider } from "@wrksz/themes/next";
import { SiteHeader } from "@/components/site-header";
import { getSiteUrl, siteDescription, siteName } from "@/lib/site";
import "./globals.css";

/** 헤더 로고용 — latin + 필요한 weight만 */
const syne = Syne({
  variable: "--font-syne",
  subsets: ["latin"],
  weight: ["800"],
  display: "swap",
  preload: true,
});

/** 헤더 내비용 — latin + 본문 weight만 */
const spaceMono = Space_Mono({
  variable: "--font-space-mono",
  subsets: ["latin"],
  weight: ["400", "700"],
  display: "swap",
  preload: true,
});

export const metadata: Metadata = {
  metadataBase: getSiteUrl(),
  title: {
    default: `${siteName} | 김진성 프론트엔드 개발자`,
    template: `%s · ${siteName}`,
  },
  description: siteDescription,
  keywords: [
    "JINLOG",
    "김진성",
    "프론트엔드",
    "React",
    "Next.js",
    "TypeScript",
    "개발 블로그",
  ],
  openGraph: {
    title: `${siteName} | 김진성 프론트엔드 개발자`,
    description: siteDescription,
    siteName,
    locale: "ko_KR",
    type: "website",
  },
  icons: {
    icon: [{ url: "/SiteIcon.png", type: "image/png" }],
    apple: [{ url: "/SiteIcon.png", type: "image/png" }],
    shortcut: "/SiteIcon.png",
  },
  twitter: {
    card: "summary_large_image",
    title: `${siteName} | 김진성 프론트엔드 개발자`,
    description: siteDescription,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
    },
  },
  verification: {
    google:
      process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ??
      "opxNdeNCNwJIc4fLIfNnmpJBdJsOKq7s2aMs5oqP0A8",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ko"
      suppressHydrationWarning
      className={`${syne.variable} ${spaceMono.variable}`}
    >
      <body>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <div className="flex min-h-dvh flex-col">
            <SiteHeader />
            {children}
          </div>
        </ThemeProvider>
      </body>
    </html>
  );
}
