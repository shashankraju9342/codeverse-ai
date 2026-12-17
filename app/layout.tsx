import type { Metadata } from "next";
import "./globals.css";
import "./arcade.css";
export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"),
  title: { default: "Codeverse AI — Learn. Practice. Build.", template: "%s | Codeverse AI" },
  description:
    "An original learning platform for coding, computer science and deliberate GATE practice.",
  openGraph: {
    title: "Codeverse AI",
    description: "Master technology through learning, practice and projects.",
    type: "website",
  },
  icons: { icon: "/favicon.svg" },
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                window.addEventListener('error', function(e) {
                  if (
                    e?.message?.includes('ethereum') ||
                    (e?.filename && e.filename.includes('chrome-extension://'))
                  ) {
                    e.stopImmediatePropagation();
                    e.preventDefault();
                  }
                }, true);
              } catch (_) {}
            `,
          }}
        />
      </head>
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{document.documentElement.dataset.theme=localStorage.getItem('codeverse-theme')||'dark'}catch(e){}",
          }}
        />
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
