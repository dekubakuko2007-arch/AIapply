"use client";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Check, FileText, ShieldCheck, LoaderCircle, Moon, Sun, Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { AuthChangeEvent, Session, User } from "@supabase/supabase-js";
import "./auth.css";

const stages = [
  { label:"PROFILE", title:"One profile. Ready for every application.", copy:"Upload your résumé once. Review the details and keep your information in one secure place.", tag:"01 / PROFILE" },
  { label:"MATCH", title:"Find roles that fit your experience.", copy:"Compare current vacancies with your skills, education and preferences.", tag:"02 / MATCH" },
  { label:"APPLY", title:"Prepare applications. Stay in control.", copy:"Review completed forms and confirm each submission.", tag:"03 / APPLY" }
];
type AuthMode = "signin" | "signup" | "recovery" | "update";

export default function AuthPage() {
  const router = useRouter();
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);
  const [stage,setStage] = useState(0);
  const [theme,setTheme] = useState<"light"|"dark">("light");
  const [mode,setMode] = useState<AuthMode>("signin");
  const [authInitialized,setAuthInitialized] = useState(false);
  const [nextPath,setNextPath] = useState("/");
  const [name,setName] = useState("");
  const [email,setEmail] = useState("");
  const [password,setPassword] = useState("");
  const [showPassword,setShowPassword] = useState(false);
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  const [error,setError] = useState("");
  const [callbackError,setCallbackError] = useState(false);
  const [callbackReason,setCallbackReason] = useState("");
  const [workspaceOpening,setWorkspaceOpening] = useState(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("aiapply.theme.v2") || "\"light\"");
      const next = saved === "dark" ? "dark" : "light";
      setTheme(next); document.documentElement.dataset.theme = next;
      const params = new URLSearchParams(window.location.search);
      if (params.get("mode") === "update-password") setMode("update");
      if (params.get("error")) {
        setCallbackError(true);
        const reason = params.get("reason") || params.get("error_description") || "";
        setCallbackReason(reason.slice(0, 180));
      }
      if (params.get("setup") === "required") setError("Supabase is not configured for this deployment. Check the preview environment variables.");
      const requested = params.get("next");
      if (requested?.startsWith("/") && !requested.startsWith("//")) setNextPath(requested);
    } catch {}
    setAuthInitialized(true);
  }, []);
  useEffect(() => {
    if (!supabase || !authInitialized) return;
    let alive = true;
    supabase.auth.getUser().then(({data}: {data:{user:User|null}}) => { if (alive && data.user && mode !== "update") router.replace(nextPath); });
    const {data:listener} = supabase.auth.onAuthStateChange((_event:AuthChangeEvent,session:Session|null) => {
      if (alive && session?.user && mode !== "update") router.replace(nextPath);
    });
    return () => { alive = false; listener.subscription.unsubscribe(); };
  }, [supabase,router,mode,authInitialized]);

  function enterWorkspace() {
    setWorkspaceOpening(true);
    window.setTimeout(() => router.replace("/?welcome=1"), 1500);
  }
  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next); document.documentElement.dataset.theme = next;
    try { localStorage.setItem("aiapply.theme.v2",JSON.stringify(next)); } catch {}
  }
  function changeMode(next: AuthMode) { setMode(next); setError(""); setMessage(""); setPassword(""); }
  function callbackUrl(next = nextPath) {
    const configuredOrigin = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");
    const origin = configuredOrigin || window.location.origin;
    return origin + "/auth/callback?next=" + encodeURIComponent(next);
  }
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setMessage("");
    if (!supabase) { setError("Authentication is not configured for this deployment."); return; }
    setBusy(true);
    try {
      if (mode === "signup") {
        const {data,error} = await supabase.auth.signUp({ email,password,options:{ data:{full_name:name.trim()}, emailRedirectTo:callbackUrl() } });
        if (error) throw error;
        if (data.session) enterWorkspace();
        else setError("Your account was created, but Supabase email confirmation is still enabled. Disable Confirm email in Supabase Auth → Providers → Email, then new registrations will open your workspace immediately.");
      } else if (mode === "signin") {
        const {error} = await supabase.auth.signInWithPassword({email,password});
        if (error) throw error;
        router.replace(nextPath);
      } else if (mode === "recovery") {
        const {error} = await supabase.auth.resetPasswordForEmail(email,{redirectTo:callbackUrl("/auth?mode=update-password")});
        if (error) throw error;
        setMessage("Password reset instructions have been sent to your email.");
      } else {
        const {error} = await supabase.auth.updateUser({password});
        if (error) throw error;
        setMessage("Your password has been updated.");
        setMode("signin"); setPassword("");
      }
    } catch (e) { setError(e instanceof Error ? e.message : "Authentication failed. Please try again."); }
    finally { setBusy(false); }
  }
  async function googleSignIn() {
    if (!supabase) { setError("Authentication is not configured for this deployment."); return; }
    setError(""); setBusy(true);
    try {
      const projectUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      if (!projectUrl || !publicKey) throw new Error("Google sign-in is not configured for this deployment.");
      const settingsResponse = await fetch(projectUrl.replace(/\\/$/, "") + "/auth/v1/settings", {
        headers: { apikey: publicKey }, cache: "no-store"
      });
      const settingsText = await settingsResponse.text();
      let authSettings: { external?: { google?: boolean } } = {};
      try { authSettings = settingsText ? JSON.parse(settingsText) : {}; }
      catch { throw new Error("Could not read Supabase sign-in settings. Please try again."); }
      if (!settingsResponse.ok) throw new Error("Could not verify Google sign-in settings (HTTP " + settingsResponse.status + ").");
      if (authSettings.external?.google !== true) {
        setError("Google sign-in is disabled in Supabase. Enable Google under Authentication → Providers → Google and add the Google Web OAuth Client ID and Secret. Then retry.");
        return;
      }
      const {data,error} = await supabase.auth.signInWithOAuth({
        provider:"google",
        options:{redirectTo:callbackUrl(mode === "signup" ? "/?welcome=1" : nextPath),skipBrowserRedirect:true}
      });
      if (error) throw error;
      if (!data.url) throw new Error("Google did not return an authorization URL. Check that the Google provider is enabled in Supabase.");
      window.location.assign(data.url);
    } catch (e) {
      const reason = e instanceof Error ? e.message : "Google sign-in failed.";
      setError(/unsupported provider|provider is not enabled/i.test(reason)
        ? "Google sign-in is not enabled in Supabase yet. Enable Google under Authentication → Providers → Google and add the Google OAuth Client ID and Secret, then retry."
        : reason);
    }
    finally { setBusy(false); }
  }

  const heading = mode === "signup" ? "Create your account." : mode === "recovery" ? "Reset your password." : mode === "update" ? "Choose a new password." : "Welcome back.";
  const description = mode === "signup" ? "Save your résumé, preferences and application history in one private workspace." : mode === "recovery" ? "We'll email you a secure password reset link." : mode === "update" ? "Set a new password for your AIapply account." : "Sign in to continue to your profile and applications.";

  return <main className="auth-film" data-stage={stage}>
    {workspaceOpening && <div className="workspace-opening" role="status" aria-live="polite"><div className="opening-mark">a.</div><div className="opening-line"/><span>PREPARING YOUR WORKSPACE</span><strong>Your next chapter starts here.</strong><small>Setting up your application desk</small><div className="opening-progress"><i/></div></div>}
    <div className="film-ambient ambient-a" aria-hidden="true"/><div className="film-ambient ambient-b" aria-hidden="true"/>
    <header className="auth-nav">
      <Link href="/" className="auth-wordmark"><span className="auth-mark">a.</span><span>aiapply</span></Link>
      <div className="auth-nav-actions"><button className="auth-theme-toggle" onClick={toggleTheme} aria-label={theme==="dark"?"Switch to light theme":"Switch to dark theme"}>{theme==="dark"?<Sun size={16}/>:<Moon size={16}/>}</button><Link href="/" className="auth-back"><ArrowLeft size={15}/> Back to overview</Link></div>
    </header>
    <section className="auth-layout">
      <div className="film-side">
        <div className="film-heading"><h1 key={stage}>{stages[stage].title}</h1><p key={"p"+stage}>{stages[stage].copy}</p></div>
        <div className="workflow-scene" aria-label="Interactive application workflow">
          <div className="scene-topline"><span>{stages[stage].tag}</span><span className="scene-live">PRODUCT WALKTHROUGH</span></div>
          <div className="workflow-board">
            <div className="workflow-steps">
              <div className={stage>=0?"step-done":""}><span>01</span><b>Résumé received</b><small>PDF / DOCX</small></div>
              <div className={stage>=0?"step-done":""}><span>02</span><b>Profile extracted</b><small>Reviewable details</small></div>
              <div className={stage>=1?"step-done":""}><span>03</span><b>Role compared</b><small>Skills & requirements</small></div>
              <div className={stage>=2?"step-current":""}><span>04</span><b>Form prepared</b><small>Your review comes next</small></div>
            </div>
            <div className="workflow-document">
              <div className="document-head"><FileText size={16}/><span>APPLICATION WORKSPACE</span><span className="document-page">01 / 04</span></div>
              <div className="document-rule"/>
              <div className="document-role"><span className="document-company">EMPLOYER PORTAL</span><b>{stage===0?"Candidate profile":stage===1?"Role requirements": "Application form"}</b><small>{stage===0?"Your uploaded details are organised for review.":stage===1?"Experience and skills are compared with the role.":"Known fields are prepared; unknown answers stay blank."}</small></div>
              <div className="document-fields">
                <div><small>{stage===0?"IDENTITY":stage===1?"SKILL MATCH":"CONTACT"}</small><b>{stage===0?"Name · Email · Location":stage===1?"Skills · Experience · Education":"Name · Email · Phone"}</b></div>
                <div><small>{stage===0?"EXPERIENCE":stage===1?"REQUIREMENTS":"ATTACHMENT"}</small><b>{stage===0?"Roles · Projects · Dates":stage===1?"Required · Preferred · Missing":"Résumé · Supporting files"}</b></div>
              </div>
              <div className="document-progress"><span style={{width:stage===0?"42%":stage===1?"68%":"86%"}}/></div>
              <div className="document-foot"><ShieldCheck size={14}/><span>{stage===2?"Ready for your review — not submitted":"No applications are submitted in this preview"}</span></div>
            </div>
          </div>
          <div className="scene-bottom"><span>WORKFLOW EXAMPLE · NOT A LIVE APPLICATION</span><span>AIAPPLY / 01</span></div>
          <button className="scene-next" onClick={()=>setStage((stage+1)%3)} aria-label="Next workflow scene"><ArrowRight size={17}/></button>
        </div>
        <div className="stage-nav">{stages.map((item,i)=><button key={item.label} className={stage===i?"active":""} onClick={()=>setStage(i)} aria-pressed={stage===i}><span>0{i+1}</span>{item.label}<i/></button>)}</div>
      </div>
      <aside className="auth-card">
        <div className="auth-card-top"><span>YOUR WORKSPACE</span><span className="auth-card-mark">a.</span></div>
        <h2>{heading}</h2><p className="auth-card-copy">{description}</p>
        {callbackError && <p className="auth-error" role="alert">Google sign-in did not finish. {callbackReason ? callbackReason.replace(/[<>]/g,"") : "Check the Google provider and allowed redirect URLs, then try again."}</p>}
        {message ? <div className="auth-sent"><span className="sent-check"><Check size={20}/></span><strong>{mode==="signup"?"Confirm your email":mode==="recovery"?"Check your inbox":"Password updated"}</strong><small>{message}</small><button onClick={()=>changeMode("signin")}>Return to sign in</button></div> : <>
          {(mode==="signin" || mode==="signup") && <button className="auth-google" onClick={googleSignIn} disabled={busy}><span className="google-g">G</span> {mode==="signup"?"Sign up with Google":"Continue with Google"} {busy?<LoaderCircle className="button-spin" size={15}/>:<ArrowRight size={16}/>}</button>}
          {(mode==="signin" || mode==="signup") && <div className="auth-divider"><span/> OR <span/></div>}
          <form className="auth-form" onSubmit={submit}>
            {mode==="signup" && <><label htmlFor="auth-name">FULL NAME</label><input id="auth-name" type="text" autoComplete="name" required minLength={2} placeholder="Your name" value={name} onChange={e=>setName(e.target.value)}/></>}
            {mode !== "update" && <><label htmlFor="auth-email">EMAIL ADDRESS</label>
            <input id="auth-email" type="email" autoComplete="email" required placeholder="you@example.com" value={email} onChange={e=>setEmail(e.target.value)}/></>}
            {mode!=="recovery" && <>
              <label htmlFor="auth-password">PASSWORD</label>
              <div className="auth-password"><input id="auth-password" type={showPassword?"text":"password"} autoComplete={mode==="signup"?"new-password":"current-password"} required minLength={8} placeholder="At least 8 characters" value={password} onChange={e=>setPassword(e.target.value)}/><button type="button" onClick={()=>setShowPassword(value=>!value)} aria-label={showPassword?"Hide password":"Show password"}>{showPassword?<EyeOff size={16}/>:<Eye size={16}/>}</button></div>
            </>}
            <button className="auth-submit" type="submit" disabled={busy}>{busy?<><LoaderCircle className="button-spin" size={15}/> Please wait…</>:<>{mode==="signup"?"Create account":mode==="recovery"?"Send reset link":mode==="update"?"Update password":"Sign in"} <ArrowRight size={16}/></>}</button>
          </form>
          {mode==="signin" && <div className="auth-form-links"><button onClick={()=>changeMode("recovery")}>Forgot password?</button><span>New here? <button onClick={()=>changeMode("signup")}>Create an account</button></span></div>}
          {mode==="signup" && <div className="auth-form-links"><span>Already have an account? <button onClick={()=>changeMode("signin")}>Sign in</button></span></div>}
          {(mode==="recovery"||mode==="update") && <div className="auth-form-links"><button onClick={()=>changeMode("signin")}>Back to sign in</button></div>}
        </>}
        {error && <p className="auth-error" role="alert">{error}</p>}
        <div className="auth-privacy"><ShieldCheck size={15}/> Your résumé and profile are private to your account.</div>
        <div className="auth-card-foot">Use accurate information when preparing applications.</div>
      </aside>
    </section>
    <footer className="auth-footer"><span>aiapply.</span><span>LESS SEARCHING. MORE TIME.</span><span>01 — 03</span></footer>
  </main>;
}
