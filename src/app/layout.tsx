/* eslint-disable filenames/match-exported */
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { type Metadata, type Viewport } from "next";
import "./globals.css";
import { ThemeProvider } from "next-themes";
import { Noto_Sans_JP } from "next/font/google";
import { Suspense } from "react";
import markApp from "@/lib/markApp";
import markFavorites from "@/lib/markFavorites";
import siteOrigin from "@/lib/siteOrigin";
import AccountSession from "./_components/AccountSession";
import AccountSync from "./_components/AccountSync";
import Layout from "./_components/Layout";
import LocalState from "./_components/LocalState";

const notoSansJP = Noto_Sans_JP({
  subsets: ["latin"],
});

/**
 * ブラウザの上端に出る色はここで指定しない。
 * React が描いた meta を後から差し替えると、React の管理下の要素を
 * 横から消すことになり、描画が落ちる。ThemeToggle が自前の meta を持つ。
 */
export const viewport: Viewport = {
  initialScale: 1,
  width: "device-width",
};

export function generateMetadata(): Metadata {
  const APP_NAME = "ComicTime";
  const APP_DEFAULT_TITLE = "ComicTime";
  const APP_TITLE_TEMPLATE = "%s - ComicTime";
  const APP_DESCRIPTION =
    "Web 漫画サイトの更新を毎日集めて、追っている作品の新しい話をまとめて確認できます。";

  return {
    appleWebApp: {
      capable: true,
      statusBarStyle: "default" as const,
      title: APP_DEFAULT_TITLE,
      // startUpImage: [],
    },
    applicationName: APP_NAME,
    description: APP_DESCRIPTION,
    formatDetection: {
      telephone: false,
    },
    metadataBase: new URL(siteOrigin),
    openGraph: {
      description: APP_DESCRIPTION,
      siteName: APP_NAME,
      title: {
        default: APP_DEFAULT_TITLE,
        template: APP_TITLE_TEMPLATE,
      },
      type: "website" as const,
    },
    title: {
      default: APP_DEFAULT_TITLE,
      template: APP_TITLE_TEMPLATE,
    },
    twitter: {
      card: "summary_large_image" as const,
      description: APP_DESCRIPTION,
      title: {
        default: APP_DEFAULT_TITLE,
        template: APP_TITLE_TEMPLATE,
      },
    },
  };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>): React.JSX.Element {
  return (
    <html lang="ja" suppressHydrationWarning={true}>
      <body className={notoSansJP.className}>
        <script dangerouslySetInnerHTML={{ __html: markFavorites }} />
        <script dangerouslySetInnerHTML={{ __html: markApp }} />
        <ThemeProvider>
          <AccountSession>
            {/*
             * LocalState は Suspense の内側に置く。外側に置くと、中が組み上がる前に
             * 手元の登録が入り、サーバーの HTML と食い違って画面を丸ごと作り直す
             */}
            <Suspense>
              <LocalState>
                <Layout>{children}</Layout>
                <AccountSync />
              </LocalState>
            </Suspense>
          </AccountSession>
        </ThemeProvider>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
