import type { Metadata } from "next";
import "./globals.css";
export const metadata:Metadata={title:"AIapply — Your job search, intelligently automated",description:"A local-first AI job discovery and application workspace.",applicationName:"AIapply"};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>;}