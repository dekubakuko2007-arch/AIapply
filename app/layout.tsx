import type { Metadata } from "next";
import "./globals.css";
export const metadata:Metadata={title:"AIapply | A clearer route to your next role",description:"Search public job feeds, prepare truthful applications and track every step in one career workspace.",applicationName:"AIapply"};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>;}