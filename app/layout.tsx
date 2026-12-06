import type { Metadata } from "next";
import "./globals.css";
import "./experience.css";
import "./theme-overrides.css";

export const metadata: Metadata = {
  title: "AIapply | Find with intention. Apply with confidence.",
  description: "Discover relevant jobs, rank them against your verified profile, and automate supported applications in batches.",
  applicationName: "AIapply"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en" data-theme="light" style={{colorScheme:"light"}}><head><script dangerouslySetInnerHTML={{__html: "try{var t=JSON.parse(localStorage.getItem(\"aiapply.theme.v2\")||\"null\");if(t===\"light\"||t===\"dark\"){document.documentElement.dataset.theme=t;document.documentElement.style.colorScheme=t}}catch(e){}"}} /></head><body>{children}</body></html>;
}
