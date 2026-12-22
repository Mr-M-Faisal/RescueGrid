import "./globals.css";
import Header from "@/components/header";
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
              "document.documentElement.dataset.theme=localStorage.theme||(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light')",
          }}
        />
        <Header />
        {children}
        <footer>
          Academic simulation only. No emergency services will be contacted.
        </footer>
      </body>
    </html>
  );
}
