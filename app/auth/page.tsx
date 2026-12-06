"use client";
import { useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { ArrowLeft, ArrowRight, Check, FileText, Send, ShieldCheck, BriefcaseBusiness, ScanText, LoaderCircle, Moon, Sun } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import "./auth.css";

const stages = [
  { label: "MATCH", title: "The right roles. Found in seconds.", copy: "Your experience is mapped against real openings, then ranked by fit.", tag: "01 / DISCOVER" },
  { label: "PREPARE", title: "One profile. Every detail in place.", copy: "Your résumé is read once. Relevant experience is shaped for each role.", tag: "02 / PREPARE" },
  { label: "APPLY", title: "Applications move. You stay in control.", copy: "Supported forms are completed, checked and submitted with clear status.", tag: "03 / APPLY" }
];
const roles = [
  { company: "Northstar Labs", role: "AI Research Intern", fit: "98% match", tone: "blue" },
  { company: "Meridian Systems", role: "Machine Learning Intern", fit: "94% match", tone: "coral" },
  { company: "Fieldwork AI", role: "Data Science Intern", fit: "91% match", tone: "green" }
];

export default function AuthPage() {
  const router = useRouter();
  const [stage, setStage] = useState(0);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [selected, setSelected] = useState(0);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const supabase = useMemo(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    return url && key ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }) : null;
  }, []);
  useEffect(() => {
    try { const saved = JSON.parse(localStorage.getItem("aiapply.theme.v2") || "\"light\""); const next = saved === "dark" ? "dark" : "light"; setTheme(next); document.documentElement.dataset.theme = next; document.documentElement.style.colorScheme = next; } catch {}
  }, []);
  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    supabase.auth.getSession().then(({ data }) => { if (alive && data.session?.user) router.replace("/"); });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => { if (alive && session?.user) router.replace("/"); });
    return () => { alive = false; listener.subscription.unsubscribe(); };
  }, [supabase, router]);
  function toggleTheme() { const next = theme === "dark" ? "light" : "dark"; setTheme(next); document.documentElement.dataset.theme = next; document.documentElement.style.colorScheme = next; try { localStorage.setItem("aiapply.theme.v2", JSON.stringify(next)); } catch {} }
  async function sendLink(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setBusy(true);
    if (!supabase) { setError("Sign-in is not configured for this deployment."); setBusy(false); return; }
    try {
      const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.origin + "/auth" } });
      if (error) throw error;
      setSent(true);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not send the sign-in link."); }
    finally { setBusy(false); }
  }
  async function googleSignIn() {
    setError(""); setBusy(true);
    if (!supabase) { setError("Sign-in is not configured for this deployment."); setBusy(false); return; }
    try {
      const { error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: window.location.origin + "/auth" } });
      if (error) throw error;
    } catch (e) { setError(e instanceof Error ? e.message : "Google sign-in is not available."); setBusy(false); }
  }
  return <main className="auth-film" data-stage={stage}>
    <div className="film-ambient ambient-a" aria-hidden="true"/><div className="film-ambient ambient-b" aria-hidden="true"/>
    <header className="auth-nav">
      <Link href="/" className="auth-wordmark"><span className="auth-mark">a.</span><span>aiapply</span></Link>
      <div className="auth-nav-actions"><button className="auth-theme-toggle" onClick={toggleTheme} aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}>{theme === "dark" ? <Sun size={16}/> : <Moon size={16}/>}</button><Link href="/" className="auth-back"><ArrowLeft size={15}/> Back to overview</Link></div>
    </header>
    <section className="auth-layout">
      <div className="film-side">
        <div className="film-heading">
          <span className="film-kicker"><i/> INTELLIGENT APPLICATION WORKFLOW</span>
          <h1 key={stage}>{stages[stage].title}</h1>
          <p key={"p"+stage}>{stages[stage].copy}</p>
        </div>
        <div className="workflow-scene" aria-label="Interactive application workflow animation">
          <div className="scene-topline"><span>{stages[stage].tag}</span><span className="scene-live"><i/> LIVE PREVIEW</span></div>
          <div className="scene-grid"/>
          <div className="scene-orbit orbit-one"/><div className="scene-orbit orbit-two"/>
          <div className="resume-chip"><FileText size={15}/><span><b>Resume.pdf</b><small>Experience extracted</small></span><Check size={14}/></div>
          <div className="scan-line"/>
          <div className="match-core"><div className="core-ring"/><div className="core-inner"><ScanText size={25}/><b>{stage === 0 ? "MATCH" : stage === 1 ? "PREP" : "APPLY"}</b><small>{stage === 0 ? "PROFILE ANALYSIS" : stage === 1 ? "FORM PERSONALISATION" : "SUBMISSION FLOW"}</small></div></div>
          <div className="role-stack">{roles.map((role, i) => <button key={role.company} className={"role-float role-"+i+(selected===i?" selected":"")} onClick={()=>setSelected(i)} aria-pressed={selected===i}>
            <span className={"role-stamp "+role.tone}><BriefcaseBusiness size={13}/></span><span className="role-copy"><b>{role.company}</b><small>{role.role}</small></span><span className="role-fit">{role.fit}</span>
          </button>)}</div>
          <div className="flow-track"><span/><span/><span/><span/><span/></div>
          <div className="scene-bottom"><span className="scene-status"><i/> {stage===0?"3 ROLES MATCHED":stage===1?"PROFILE READY":"APPLICATIONS IN PROGRESS"}</span><span>AIAPPLY / 01</span></div>
          <div className="floating-note note-a"><Check size={12}/> Skills aligned</div>
          <div className="floating-note note-b"><Send size={12}/> Form checked</div>
          <button className="scene-next" onClick={()=>setStage((stage+1)%3)} aria-label="Next workflow scene"><ArrowRight size={17}/></button>
        </div>
        <div className="stage-nav">{stages.map((item,i)=><button key={item.label} className={stage===i?"active":""} onClick={()=>setStage(i)} aria-pressed={stage===i}><span>0{i+1}</span>{item.label}<i/></button>)}</div>
      </div>
      <aside className="auth-card">
        <div className="auth-card-top"><span>YOUR WORKSPACE</span><span className="auth-card-mark">a.</span></div>
        <h2>{sent ? "Check your inbox." : "Pick up where you left off."}</h2>
        <p className="auth-card-copy">{sent ? "Your secure sign-in link is on its way." : "Sign in to manage your search and applications."}</p>
        {sent ? <div className="auth-sent"><span className="sent-check"><Check size={20}/></span><strong>{email}</strong><small>Open the link in your email to continue.</small><button onClick={()=>setSent(false)}>Use another email</button></div> : <>
          <button className="auth-google" onClick={googleSignIn} disabled={busy}><span className="google-g">G</span> Continue with Google <ArrowRight size={16}/></button>
          <div className="auth-divider"><span/> OR <span/></div>
          <form className="auth-form" onSubmit={sendLink}>
            <label htmlFor="auth-email">EMAIL ADDRESS</label>
            <input id="auth-email" type="email" autoComplete="email" required placeholder="you@example.com" value={email} onChange={e=>setEmail(e.target.value)}/>
            <button className="auth-submit" type="submit" disabled={busy||!email.includes("@")}>{busy ? <><LoaderCircle className="button-spin" size={15}/> Sending link…</> : <>Continue with email <ArrowRight size={16}/></>}</button>
          </form>
        </>}
        {error && <p className="auth-error" role="alert">{error}</p>}
        <div className="auth-privacy"><ShieldCheck size={15}/> Your account stays private and secure.</div>
        <div className="auth-card-foot">By continuing, you agree to use accurate information in your applications.</div>
      </aside>
    </section>
    <footer className="auth-footer"><span>aiapply.</span><span>LESS SEARCHING. MORE MOMENTUM.</span><span>01 — 03</span></footer>
  </main>;
}
