import "./globals.css";
import { LanguageProvider, Notice } from "@/context/locale";
import Header from "@/components/layout/header";
export const metadata = {
  title: "RescueGrid • Faisalabad",
  description: "A simulated emergency coordination network for Faisalabad",
  icons: { icon: "/icon-192.png" },
};
export default function Layout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{document.documentElement.dataset.theme=localStorage.theme||(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light');if(localStorage.language==='ur'){document.documentElement.dir='rtl';document.documentElement.lang='ur'}}catch{}",
          }}
        />
        <LanguageProvider>
          <Header />
          <div id="content" tabIndex={-1}>
            {children}
          </div>
          <Notice />
        </LanguageProvider>
      </body>
    </html>
  );
}
