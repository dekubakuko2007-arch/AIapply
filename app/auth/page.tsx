"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { ArrowLeft, ArrowRight, Check, Mail, ShieldCheck, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import "./auth.css";

const scenes = [
  { name: "Discover", title: "Somewhere, your next chapter is taking shape.", copy: "A quieter way to find work that feels worth moving towards.", number: "01", flower: "iris" },
  { name: "Prepare", title: "Let your experience open the right doors.", copy: "Bring your story, your strengths and your next ambition together.", number: "02", flower: "peony" },
  { name: "Move", title: "Turn possibility into a first step.", copy: "Keep every application close, considered and moving forward.", number: "03", flower: "cosmos" }
];

function Flower({ className = "" }: { className?: string }) {
  return <span className={"auth-flower " + className} aria-hidden="true">
    <i className="petal p1"/><i className="petal p2"/><i className="petal p3"/><i className="petal p4"/><i className="petal p5"/><i className="petal p6"/><i className="petal p7"/><i className="flower-heart"/>
  </span>;
}

export default function AuthPage() {
  const router = useRouter();
  const [scene, setScene] = useState(0);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [bloom, setBloom] = useState(true);
  const supabase = useMemo(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    return url && key ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }) : null;
  }, []);

  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    supabase.auth.getSession().then(({ data }) => { if (alive && data.session?.user) router.replace("/"); });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => { if (alive && session?.user) router.replace("/"); });
    return () => { alive = false; listener.subscription.unsubscribe(); };
  }, [supabase, router]);

  async function sendLink(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setBusy(true);
    if (!supabase) { setError("Sign-in is not configured for this deployment yet."); setBusy(false); return; }
    try {
      const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.origin + "/auth" } });
      if (error) throw error;
      setSent(true);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not send the sign-in link."); }
    finally { setBusy(false); }
  }

  async function googleSignIn() {
    setError(""); setBusy(true);
    if (!supabase) { setError("Sign-in is not configured for this deployment yet."); setBusy(false); return; }
    try {
      const { error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: window.location.origin + "/auth" } });
      if (error) throw error;
    } catch (e) { setError(e instanceof Error ? e.message : "Google sign-in is not available yet."); setBusy(false); }
  }

  return <main className="auth-film" data-scene={scene}>
    <div className="auth-film-grain" aria-hidden="true"/>
    <div className="auth-film-light light-one" aria-hidden="true"/>
    <div className="auth-film-light light-two" aria-hidden="true"/>
    <header className="auth-nav">
      <Link href="/" className="auth-wordmark"><span className="auth-mark">a<span>.</span></span><span>aiapply</span></Link>
      <Link href="/" className="auth-back"><ArrowLeft size={15}/> Back to overview</Link>
    </header>

    <section className="auth-composition">
      <div className="auth-story">
        <div className={"auth-garden " + (bloom ? "" : "bloom-off")} aria-label="Animated botanical scene">
          <div className="garden-moon"/>
          <div className="garden-horizon"/>
          <div className="garden-arch arch-one"/><div className="garden-arch arch-two"/>
          <div className="garden-water"/>
          <div className="garden-stem stem-one"><i/><i/><Flower className="flower-one"/></div>
          <div className="garden-stem stem-two"><i/><i/><Flower className="flower-two"/></div>
          <div className="garden-stem stem-three"><i/><Flower className="flower-three"/></div>
          <div className="garden-stem stem-four"><i/><Flower className="flower-four"/></div>
          <div className="garden-stem stem-five"><i/><Flower className="flower-five"/></div>
          <span className="floating-petal fp1"/><span className="floating-petal fp2"/><span className="floating-petal fp3"/><span className="floating-petal fp4"/><span className="floating-petal fp5"/><span className="floating-petal fp6"/>
          <div className="garden-caption"><span>AN OPENING, A POSSIBILITY</span><span>CHAPTER {scenes[scene].number}</span></div>
          <button className={"garden-bloom " + (bloom ? "is-open" : "")} onClick={() => setBloom(value => !value)} aria-label="Open or close the flowers"><Sparkles size={15}/></button>
        </div>
        <div className="auth-story-copy">
          <div className="auth-kicker"><span/> A CAREER IN BLOOM <span className="auth-kicker-line"/></div>
          <h1 key={scene}>{scenes[scene].title}</h1>
          <p key={"copy-" + scene}>{scenes[scene].copy}</p>
          <div className="auth-chapters" aria-label="Explore the experience">
            {scenes.map((item, index) => <button key={item.name} className={scene === index ? "active" : ""} onClick={() => setScene(index)} aria-pressed={scene === index}><span>{item.number}</span>{item.name}<i/></button>)}
          </div>
        </div>
      </div>

      <aside className="auth-card">
        <div className="auth-card-top"><span>YOUR NEXT CHAPTER</span><span className="auth-card-mark">A.</span></div>
        <div className="auth-card-heading">{sent ? "You're nearly in." : "Welcome to a better beginning."}</div>
        <p className="auth-card-copy">{sent ? "A secure sign-in link is on its way. Open it on this device to continue." : "Sign in to bring your opportunities and applications together."}</p>
        {sent ? <div className="auth-sent"><span className="auth-sent-icon"><Mail size={20}/></span><strong>{email}</strong><small>Check your inbox and spam folder for your sign-in link.</small><button onClick={() => setSent(false)}>Use a different email</button></div> : <>
          <button className="auth-google" onClick={googleSignIn} disabled={busy}><span className="google-g">G</span> Continue with Google <ArrowRight size={16}/></button>
          <div className="auth-divider"><span/> OR <span/></div>
          <form className="auth-form" onSubmit={sendLink}>
            <label htmlFor="auth-email">EMAIL ADDRESS</label>
            <input id="auth-email" type="email" autoComplete="email" required placeholder="you@example.com" value={email} onChange={e => setEmail(e.target.value)}/>
            <button className="auth-submit" type="submit" disabled={busy || !email.includes("@")}>{busy ? "Sending your link…" : "Continue with email"} <ArrowRight size={16}/></button>
          </form>
        </>}
        {error && <p className="auth-error" role="alert">{error}</p>}
        <div className="auth-privacy"><ShieldCheck size={15}/> Your profile and application details stay private.</div>
        <div className="auth-card-foot">By continuing, you agree to provide accurate information in your applications.</div>
      </aside>
    </section>

    <footer className="auth-footer"><span>aiapply<span>.</span></span><span>MAKE EVERY APPLICATION COUNT.</span><span>01 / 03</span></footer>
  </main>;
}
