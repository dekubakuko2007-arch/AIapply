"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient, type User } from "@supabase/supabase-js";
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff, Mail, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

const scenes = [
  { name: "Find", title: "A better search starts here.", copy: "One profile. A clearer view of the opportunities worth your time.", number: "01" },
  { name: "Prepare", title: "Your work, carefully represented.", copy: "Keep your experience and documents in one private workspace.", number: "02" },
  { name: "Apply", title: "Make the next move count.", copy: "Follow every application from first match to employer response.", number: "03" }
];

export default function AuthPage() {
  const router = useRouter();
  const [scene, setScene] = useState(0);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [user, setUser] = useState<User | null>(null);
  const supabase = useMemo(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    return url && key ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }) : null;
  }, []);

  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    supabase.auth.getSession().then(({ data }) => {
      if (alive && data.session?.user) { setUser(data.session.user); router.replace("/"); }
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (alive && session?.user) { setUser(session.user); router.replace("/"); }
    });
    return () => { alive = false; listener.subscription.unsubscribe(); };
  }, [supabase, router]);

  async function sendLink(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setBusy(true);
    if (!supabase) { setError("Authentication is not configured for this deployment yet."); setBusy(false); return; }
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: { emailRedirectTo: window.location.origin + "/auth" }
      });
      if (error) throw error;
      setSent(true);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not send the sign-in link."); }
    finally { setBusy(false); }
  }

  async function googleSignIn() {
    setError(""); setBusy(true);
    if (!supabase) { setError("Authentication is not configured for this deployment yet."); setBusy(false); return; }
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: window.location.origin + "/auth" }
      });
      if (error) throw error;
    } catch (e) { setError(e instanceof Error ? e.message : "Google sign-in is not available yet."); setBusy(false); }
  }

  return <main className="auth-film">
    <div className="auth-grain" aria-hidden="true"/>
    <header className="auth-nav">
      <Link href="/" className="auth-wordmark"><span className="auth-monogram">A</span><span>AIAPPLY</span></Link>
      <Link href="/" className="auth-back"><ArrowLeft size={15}/> Back to workspace</Link>
    </header>
    <section className="auth-stage">
      <div className="auth-cinema">
        <div className="auth-scene-image" aria-hidden="true">
          <div className="film-window"><div className="film-sky"/><div className="film-sun"/><div className="film-city city-far"/><div className="film-city city-mid"/><div className="film-city city-near"/><div className="film-platform"/><div className="film-rail rail-one"/><div className="film-rail rail-two"/></div>
          <div className="film-caption"><span>THE NEXT CHAPTER</span><span>AIAPPLY / 2026</span></div>
        </div>
        <div className="auth-editorial">
          <div className="auth-index">A CAREER, IN MOTION <span>{scenes[scene].number} / 03</span></div>
          <h1 key={scene}>{scenes[scene].title}</h1>
          <p key={"copy-"+scene}>{scenes[scene].copy}</p>
          <div className="auth-scene-controls" aria-label="Explore AIapply">
            {scenes.map((item, index) => <button key={item.name} className={scene === index ? "selected" : ""} onClick={() => setScene(index)} aria-pressed={scene === index}><span>{item.number}</span>{item.name}</button>)}
          </div>
        </div>
      </div>
      <aside className="auth-card">
        <div className="auth-card-top"><span>YOUR PRIVATE WORKSPACE</span><ShieldCheck size={17}/></div>
        <div className="auth-card-title">{sent ? "Check your inbox." : "Welcome back."}</div>
        <p className="auth-card-copy">{sent ? "Your sign-in link is on its way. Open it on this device to continue." : "Sign in to keep your profile, applications and progress together."}</p>
        {sent ? <div className="auth-sent"><span className="auth-sent-icon"><Mail size={20}/></span><strong>{email}</strong><small>Check your inbox and spam folder. The link expires for your security.</small><button onClick={() => setSent(false)}>Use a different email</button></div> : <>
          <button className="auth-google" onClick={googleSignIn} disabled={busy}><span className="google-g">G</span> Continue with Google <ArrowRight size={15}/></button>
          <div className="auth-divider"><span/>OR USE EMAIL<span/></div>
          <form className="auth-form" onSubmit={sendLink}>
            <label htmlFor="auth-email">Email address</label>
            <input id="auth-email" type="email" autoComplete="email" required placeholder="you@example.com" value={email} onChange={e => setEmail(e.target.value)}/>
            <button className="auth-submit" type="submit" disabled={busy || !email.includes("@")}>{busy ? "Sending link…" : "Send secure sign-in link"} <ArrowRight size={16}/></button>
          </form>
        </>}
        {error && <p className="auth-error" role="alert">{error}</p>}
        <div className="auth-privacy"><Check size={13}/> Your profile stays yours. We never sell your application data.</div>
        <div className="auth-card-foot">By continuing, you agree to use AIapply responsibly and provide accurate application information.</div>
      </aside>
    </section>
    <footer className="auth-footer"><span>AIAPPLY</span><span>FIND WITH INTENTION. APPLY WITH CONFIDENCE.</span><span>01 — 03</span></footer>
  </main>;
}
