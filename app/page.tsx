"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient, type User } from "@supabase/supabase-js";
import {
  Activity, ArrowDownUp, ArrowRight, ArrowUpRight, BadgeCheck, BriefcaseBusiness,
  Check, ChevronDown, CircleHelp, Cloud, Command, Compass, FileText, Filter,
  Globe2, LayoutDashboard, LoaderCircle, LockKeyhole, Moon, Pause, Play,
  Plus, RefreshCw, Search, Settings2, ShieldCheck, Sun, Target,
  Trash2, Upload, X, Zap
} from "lucide-react";
import type { CandidateProfile, Job, TrackedApplication } from "@/lib/types";
import { EMPTY_PROFILE } from "@/lib/types";

type View = "overview" | "discover" | "autopilot" | "activity" | "profile";
type CloudConfig = { url: string; key: string };
type BatchResult = { id: string; jobId: string; title: string; company: string; status: string; message?: string };
type BatchState = { id: string; state: string; total: number; completed: number; results: BatchResult[]; current?: string };
const STORE = {
  profile: "aiapply.profile.v2", apps: "aiapply.apps.v2", saved: "aiapply.saved.v2",
  cloud: "aiapply.cloud.v2", agent: "aiapply.agent.v2", theme: "aiapply.theme.v2",
  ai: "aiapply.ai.v2", sources: "aiapply.sources.v2"
};
const DEFAULT_CLOUD: CloudConfig = {
  url: process.env.NEXT_PUBLIC_SUPABASE_URL || "",
  key: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ""
};
const DEFAULT_AI = { provider: "openrouter", model: "openrouter/free", apiKey: "" };
function read<T>(key: string, fallback: T): T {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) as T : fallback; }
  catch { return fallback; }
}
function makeId() { return crypto.randomUUID?.() || String(Date.now() + Math.random()); }
function cleanDate(value?: string) {
  if (!value) return "Recently added";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Recently added" : date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
function statusName(status: TrackedApplication["status"]) {
  return ({ saved: "Queued", prepared: "Ready", applied: "Submitted", interview: "Interview", offer: "Offer", rejected: "Closed" } as Record<string, string>)[status];
}
function scoreJob(job: Job, profile: CandidateProfile) {
  const words = (profile.skills + " " + profile.headline + " " + profile.targetRoles + " " + profile.resumeText).toLowerCase().split(/[^a-z0-9+#.]+/).filter(word => word.length > 2);
  const text = (job.title + " " + job.description + " " + (job.tags || []).join(" ")).toLowerCase();
  const hits = [...new Set(words)].filter(word => text.includes(word)).length;
  return Math.min(98, Math.max(38, 48 + Math.min(35, hits * 5) + (job.remote ? 5 : 0) + (job.postedAt ? 3 : 0)));
}

function extractResumeFacts(raw: string): Partial<CandidateProfile> {
  const lines = raw.split(/\r?\n/).map(line => line.replace(/\s+/g, " ").trim()).filter(Boolean);
  const facts: Partial<CandidateProfile> = {};
  const email = raw.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0];
  const phone = raw.match(/(?:\+?\d[\d\s().-]{7,}\d)/)?.[0]?.replace(/\s+/g, " ").trim();
  const urls = [...raw.matchAll(/https?:\/\/[^\s)>]+/gi)].map(match => match[0].replace(/[),.;]+$/, ""));
  const links = urls.filter(url => /linkedin|github|portfolio|\.dev\b|\.me\b/i.test(url));
  if (email) facts.email = email;
  if (phone && phone.replace(/\D/g, "").length >= 9 && phone.replace(/\D/g, "").length <= 15) facts.phone = phone;
  if (links.length) facts.links = [...new Set(links)].join(" · ");
  const nameLine = lines.slice(0, 8).find(line => /^[A-Z][A-Za-z.'’-]+(?:\s+[A-Z][A-Za-z.'’-]+){1,3}$/.test(line) && !/@|https?:|\d/.test(line));
  if (nameLine) facts.fullName = nameLine;
  const skillCatalog = ["Python","Java","JavaScript","TypeScript","C","C++","C#","SQL","HTML","CSS","React","Next.js","Node.js","TensorFlow","PyTorch","Scikit-learn","Pandas","NumPy","OpenCV","NLP","Machine Learning","Deep Learning","Data Science","Power BI","Tableau","AWS","Azure","Docker","Git","Linux","FastAPI","Flask","Django","PostgreSQL","MongoDB","Supabase","Figma"];
  const foundSkills = skillCatalog.filter(skill => new RegExp("(^|[^a-z0-9+#.])" + skill.replace(/[.*+?^${}()|[\]\\]/g, match => "\\" + match) + "([^a-z0-9+#.]|$)", "i").test(raw));
  if (foundSkills.length) facts.skills = [...new Set(foundSkills)].join(", ");
  const section = (heading: RegExp, stop: RegExp) => {
    const start = lines.findIndex(line => heading.test(line));
    if (start < 0) return "";
    const collected: string[] = [];
    for (const line of lines.slice(start + 1)) {
      if (stop.test(line) && collected.length) break;
      collected.push(line);
      if (collected.join(" ").length > 1800) break;
    }
    return collected.join("\n").slice(0, 1800).trim();
  };
  const headings = /^(education|academic background|qualifications|work experience|professional experience|experience|employment history|projects|technical skills|skills|certifications|achievements)\b/i;
  const education = section(/^(education|academic background|qualifications)\b/i, headings);
  const experience = section(/^(work experience|professional experience|experience|employment history|projects)\b/i, headings);
  if (education) facts.education = education;
  if (experience) facts.experience = experience;
  return facts;
}

export default function Home() {
  const [view, setView] = useState<View>("overview");
  const [profile, setProfile] = useState<CandidateProfile>(EMPTY_PROFILE);
  const [apps, setApps] = useState<TrackedApplication[]>([]);
  const [saved, setSaved] = useState<Job[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [lastRefreshed, setLastRefreshed] = useState("");
  const [query, setQuery] = useState("AI / machine learning intern");
  const [location, setLocation] = useState("India");
  const [level, setLevel] = useState("any");
  const [employment, setEmployment] = useState("any");
  const [remoteOnly, setRemoteOnly] = useState(false);
  const [sources, setSources] = useState("");
  const [adzuna, setAdzuna] = useState({ appId: "", appKey: "" });
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<{ source: string; error: string }[]>([]);
  const [notice, setNotice] = useState("");
  const [filter, setFilter] = useState("all");
  const [theme, setTheme] = useState<"light" | "dark">("dark");
  const [ready, setReady] = useState(false);
  const [cloud, setCloud] = useState<CloudConfig>(DEFAULT_CLOUD);
  const [user, setUser] = useState<User | null>(null);
  const [email, setEmail] = useState("");
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudReady, setCloudReady] = useState(false);
  const [lastSynced, setLastSynced] = useState("");
  const [agentUrl, setAgentUrl] = useState("http://127.0.0.1:8787");
  const [agentToken, setAgentToken] = useState("");
  const [resumeFilePath, setResumeFilePath] = useState("");
  const [resumeFileName, setResumeFileName] = useState("");
  const [resumeUploadBusy, setResumeUploadBusy] = useState(false);
  const [resumeSearchPending, setResumeSearchPending] = useState(false);
  const [agentState, setAgentState] = useState("offline");
  const [batch, setBatch] = useState<BatchState | null>(null);
  const [batchBusy, setBatchBusy] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [ai, setAI] = useState(DEFAULT_AI);
  const [aiScores, setAiScores] = useState<Record<string, number>>({});
  const [aiReasons, setAiReasons] = useState<Record<string, string>>({});
  const [aiRanking, setAiRanking] = useState(false);
  const [companyBoardsOpen, setCompanyBoardsOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const supabase = useMemo(() => {
    if (!cloud.url || !cloud.key) return null;
    try { return createClient(new URL(cloud.url).origin, cloud.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }); }
    catch { return null; }
  }, [cloud.url, cloud.key]);

  useEffect(() => {
    setProfile(read(STORE.profile, EMPTY_PROFILE));
    setApps(read(STORE.apps, []));
    setSaved(read(STORE.saved, []));
    setCloud(read(STORE.cloud, DEFAULT_CLOUD));
    setSources(read(STORE.sources, ""));
    setTheme(read<"light" | "dark">(STORE.theme, "dark"));
    const agent = read(STORE.agent, { url: "http://127.0.0.1:8787" });
    setAgentUrl(agent.url);
    setAgentToken(sessionStorage.getItem("aiapply.agent.token") || "");
    setResumeFilePath(localStorage.getItem("aiapply.resume.path") || "");
    setResumeFileName(localStorage.getItem("aiapply.resume.name") || "");
    const savedAI = read(STORE.ai, DEFAULT_AI);
    savedAI.apiKey = sessionStorage.getItem("aiapply.ai.key") || "";
    setAI(savedAI);
    setAdzuna({ appId: sessionStorage.getItem("aiapply.adzuna.id") || "", appKey: sessionStorage.getItem("aiapply.adzuna.key") || "" });
    setReady(true);
  }, []);
  useEffect(() => { if (!ready) return; localStorage.setItem(STORE.profile, JSON.stringify(profile)); }, [profile, ready]);
  useEffect(() => { if (!ready) return; localStorage.setItem(STORE.apps, JSON.stringify(apps)); }, [apps, ready]);
  useEffect(() => { if (!ready) return; localStorage.setItem(STORE.saved, JSON.stringify(saved)); }, [saved, ready]);
  useEffect(() => { if (!ready) return; localStorage.setItem(STORE.cloud, JSON.stringify(cloud)); }, [cloud, ready]);
  useEffect(() => { if (!ready) return; localStorage.setItem(STORE.sources, sources); }, [sources, ready]);
  useEffect(() => {
    if (!ready) return;
    document.documentElement.dataset.theme = theme;
    localStorage.setItem(STORE.theme, JSON.stringify(theme));
  }, [theme, ready]);
  useEffect(() => {
    if (!ready) return;
    localStorage.setItem(STORE.agent, JSON.stringify({ url: agentUrl }));
    if (agentToken) sessionStorage.setItem("aiapply.agent.token", agentToken);
    else sessionStorage.removeItem("aiapply.agent.token");
  }, [agentUrl, agentToken, ready]);
  useEffect(() => {
    if (!ready) return;
    const { apiKey, ...safe } = ai;
    localStorage.setItem(STORE.ai, JSON.stringify(safe));
    if (apiKey) sessionStorage.setItem("aiapply.ai.key", apiKey);
    else sessionStorage.removeItem("aiapply.ai.key");
  }, [ai, ready]);
  useEffect(() => {
    if (!ready) return;
    if (adzuna.appId) sessionStorage.setItem("aiapply.adzuna.id", adzuna.appId);
    else sessionStorage.removeItem("aiapply.adzuna.id");
    if (adzuna.appKey) sessionStorage.setItem("aiapply.adzuna.key", adzuna.appKey);
    else sessionStorage.removeItem("aiapply.adzuna.key");
  }, [adzuna, ready]);
  useEffect(() => { if (!notice) return; const timer = window.setTimeout(() => setNotice(""), 4200); return () => window.clearTimeout(timer); }, [notice]);

  useEffect(() => {
    if (!supabase || !ready) { setUser(null); setCloudReady(false); return; }
    let alive = true;
    supabase.auth.getSession().then(({ data }) => { if (alive) setUser(data.session?.user || null); });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (alive) { setUser(session?.user || null); if (!session) setCloudReady(false); }
    });
    return () => { alive = false; listener.subscription.unsubscribe(); };
  }, [supabase, ready]);
  useEffect(() => {
    if (!supabase || !user || !ready) return;
    let cancelled = false;
    setCloudReady(false);
    (async () => {
      const { data, error } = await supabase.from("user_workspace").select("profile,applications,saved_jobs,updated_at").eq("user_id", user.id).maybeSingle();
      if (cancelled) return;
      if (error) { setNotice("Cloud workspace is not ready. The Supabase database schema still needs to be installed."); return; }
      if (data) {
        setProfile((data.profile as CandidateProfile) || EMPTY_PROFILE);
        setApps((data.applications as TrackedApplication[]) || []);
        setSaved((data.saved_jobs as Job[]) || []);
        setLastSynced(data.updated_at || "");
      } else {
        const { error: insertError } = await supabase.from("user_workspace").upsert({
          user_id: user.id, profile, applications: apps, saved_jobs: saved, updated_at: new Date().toISOString()
        }, { onConflict: "user_id" });
        if (insertError) { setNotice("Could not initialise cloud workspace: " + insertError.message); return; }
      }
      setCloudReady(true);
    })();
    return () => { cancelled = true; };
  }, [supabase, user, ready]);
  useEffect(() => {
    if (!supabase || !user || !cloudReady) return;
    const timer = window.setTimeout(async () => {
      const { error } = await supabase.from("user_workspace").upsert({
        user_id: user.id, profile, applications: apps, saved_jobs: saved, updated_at: new Date().toISOString()
      }, { onConflict: "user_id" });
      if (!error) setLastSynced(new Date().toISOString());
      else setNotice("Cloud sync paused: " + error.message);
    }, 1400);
    return () => window.clearTimeout(timer);
  }, [supabase, user, cloudReady, profile, apps, saved]);


  useEffect(() => {
    if (!ready) return;
    const key = "aiapply.daily.feed-check.v1";
    const previous = Number(localStorage.getItem(key) || "0");
    if (Date.now() - previous < 24 * 60 * 60 * 1000) return;
    void searchJobs();
  }, [ready]);

  useEffect(() => {
    if (!resumeSearchPending || loading || !profile.resumeText.trim()) return;
    if (!jobs.length) {
      setResumeSearchPending(false);
      notify("Resume scanned, but no listings were returned. Try another location or search term.");
      return;
    }
    const matches = [...jobs]
      .map(job => ({ job, score: scoreJob(job, profile) }))
      .filter(item => item.score >= 68)
      .sort((a, b) => b.score - a.score)
      .slice(0, 100);
    if (!matches.length) {
      setResumeSearchPending(false);
      notify("Resume scanned. No strong matches met the current 65% threshold; broaden your target roles or location.");
      return;
    }
    setApps(current => [
      ...matches.filter(({ job }) => !current.some(app => app.job.id === job.id))
        .map(({ job }) => ({ id: makeId(), job, status: "saved" as const, createdAt: new Date().toISOString(), notes: "Matched from uploaded resume." })),
      ...current
    ]);
    setSaved(current => [...matches.map(item => item.job).filter(job => !current.some(item => item.id === job.id)), ...current]);
    setSelected(matches.map(item => item.job.id));
    setResumeSearchPending(false);
    setView("autopilot");
    notify("Resume matched " + matches.length + " roles. Review the queue, then confirm the application batch.");
  }, [resumeSearchPending, loading, jobs, profile.resumeText]);
  useEffect(() => {
    if (!ready || !jobs.length) return;
    const refresh = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const response = await fetch("/api/jobs", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            query, location, seniority: level, employmentType: employment,
            remoteOnly, sources: sources.split(/[\\n,]+/).map(value => value.trim()).filter(Boolean),
            adzuna, limit: 100
          })
        });
        if (!response.ok) return;
        const data = await response.json();
        const incoming: Job[] = data.jobs || [];
        if (incoming.length) {
          setJobs(incoming);
          setErrors(data.errors || []);
          setLastRefreshed(data.refreshedAt || new Date().toISOString());
        }
      } catch { /* Keep the last successful results during transient feed failures. */ }
    };
    const timer = window.setInterval(refresh, 60_000);
    return () => window.clearInterval(timer);
  }, [ready, query, location, level, employment, remoteOnly, sources, adzuna, jobs.length]);

  const counts = useMemo(() => ({
    queued: apps.filter(app => app.status === "saved").length,
    applied: apps.filter(app => ["applied", "interview", "offer"].includes(app.status)).length,
    review: apps.filter(app => app.status === "prepared").length,
    responses: apps.filter(app => ["interview", "offer", "rejected"].includes(app.status)).length
  }), [apps]);
  const queue = useMemo(() => apps.filter(app => app.status === "saved" || app.status === "prepared"), [apps]);
  const getMatchScore = (job: Job) => aiScores[job.id] ?? scoreJob(job, profile);
  const rankedJobs = useMemo(() => [...jobs].sort((a, b) => (aiScores[b.id] ?? scoreJob(b, profile)) - (aiScores[a.id] ?? scoreJob(a, profile))), [jobs, profile, aiScores]);
  const notify = (message: string) => setNotice(message);
  const updateProfile = (key: keyof CandidateProfile, value: string) => setProfile(current => ({ ...current, [key]: value }));
  const updateStatus = (id: string, status: TrackedApplication["status"]) => {
    setApps(current => current.map(app => app.id === id ? { ...app, status, updatedAt: new Date().toISOString() } : app));
  };

  async function searchJobs() {
    setLoading(true); setErrors([]);
    try {
      const response = await fetch("/api/jobs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
        query, location, seniority: level, employmentType: employment, remoteOnly,
        sources: sources.split(/[\n,]+/).map(value => value.trim()).filter(Boolean), adzuna, limit: 100
      }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Job search failed");
      setJobs(data.jobs || []); setErrors(data.errors || []); setLastRefreshed(data.refreshedAt || new Date().toISOString()); localStorage.setItem("aiapply.daily.feed-check.v1", String(Date.now())); setView("discover");
      setSelected((data.jobs || []).filter((job: Job) => getMatchScore(job) >= 68).slice(0, 30).map((job: Job) => job.id));
      notify("Found " + (data.jobs || []).length + " listings. Roles are ranked against your profile.");
    } catch (error) { notify(error instanceof Error ? error.message : "Job search failed."); }
    finally { setLoading(false); }
  }
  function addToQueue(job: Job) {
    setSaved(current => current.some(item => item.id === job.id) ? current : [job, ...current]);
    setApps(current => current.some(app => app.job.id === job.id) ? current : [{ id: makeId(), job, status: "saved", createdAt: new Date().toISOString(), notes: "" }, ...current]);
    notify("Added to the Auto-Apply queue.");
  }
  function addRecommendedToQueue() {
    const recommendations = rankedJobs.filter(job => getMatchScore(job) >= 68).slice(0, 100);
    if (!recommendations.length) { notify("Search first to build a ranked application queue."); return; }
    setSaved(current => [...recommendations.filter(job => !current.some(item => item.id === job.id)), ...current]);
    setApps(current => [...recommendations.filter(job => !current.some(app => app.job.id === job.id)).map(job => ({ id: makeId(), job, status: "saved" as const, createdAt: new Date().toISOString(), notes: "" })), ...current]);
    setSelected(recommendations.map(job => job.id));
    setView("autopilot");
    notify("Added " + recommendations.length + " high-match roles to your apply queue.");
  }
  function toggleSelected(id: string) {
    setSelected(current => current.length === 0 ? queue.filter(app => app.job.id !== id).map(app => app.job.id) : current.includes(id) ? current.filter(item => item !== id) : [...current, id]);
  }
  async function agentRequest(path: string, method = "GET", payload?: unknown) {
    const response = await fetch(agentUrl + path, {
      method, headers: { Authorization: "Bearer " + agentToken, ...(payload ? { "Content-Type": "application/json" } : {}) },
      ...(payload ? { body: JSON.stringify(payload) } : {})
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Local automation agent request failed");
    return data;
  }
  async function checkAgent() {
    try { await agentRequest("/health"); setAgentState("online"); notify("Local automation engine connected."); }
    catch { setAgentState("offline"); notify("Start the local AIapply companion and check its token."); }
  }
  async function rankWithAI() {
    if (ai.provider !== "ollama" && !ai.apiKey.trim()) { setView("profile"); notify("Connect an AI provider key first."); return; }
    if (ai.provider === "ollama" && !agentToken) { setView("profile"); notify("Connect the local browser engine to use Ollama."); return; }
    const candidates = jobs.slice(0, 100);
    if (!candidates.length) return;
    setAiRanking(true);
    try {
      const prompt = "Rank these job openings for the candidate. Return ONLY valid JSON in this shape: {\"scores\":[{\"id\":string,\"score\":integer 0-100,\"reason\":string}]}. Score evidence fit, required skills, role seniority, candidate education/experience, location and employment preferences. Do not treat missing facts as positive. This is a profile alignment score, not a hiring probability. Include every supplied job id exactly once.\nCANDIDATE:\n" + JSON.stringify({ headline: profile.headline, skills: profile.skills, experience: profile.experience, education: profile.education, resumeText: profile.resumeText, targetRoles: profile.targetRoles, preferredLocations: profile.preferredLocations, minimumSalary: profile.minimumSalary }) + "\nJOBS:\n" + JSON.stringify(candidates.map(job => ({ id: job.id, title: job.title, company: job.company, location: job.location, employmentType: job.employmentType, salary: job.salary, tags: job.tags, description: job.description.slice(0, 1600) })));
      const local = ai.provider === "ollama";
      const response = local
        ? await agentRequest("/ai", "POST", { model: ai.model, system: "You are a careful job matching engine. Never invent candidate experience. Return valid JSON only.", prompt })
        : await fetch("/api/ai", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ provider: ai.provider, apiKey: ai.apiKey, model: ai.model, system: "You are a careful job matching engine. Never invent candidate experience. Return valid JSON only.", prompt }) }).then(async result => { const data = await result.json(); if (!result.ok) throw new Error(data.error || "AI ranking failed"); return data; });
      const raw = String(response.content || "");
      const json = raw.match(/\{[\s\S]*\}/)?.[0];
      if (!json) throw new Error("The AI provider did not return a valid ranking response.");
      const parsed = JSON.parse(json);
      const allowedIds = new Set(candidates.map(job => job.id));
      const scores: Record<string, number> = {}, reasons: Record<string, string> = {};
      for (const item of Array.isArray(parsed.scores) ? parsed.scores : []) {
        if (!allowedIds.has(String(item.id))) continue;
        const score = Number(item.score);
        if (!Number.isFinite(score)) continue;
        scores[String(item.id)] = Math.max(0, Math.min(100, Math.round(score)));
        reasons[String(item.id)] = String(item.reason || "Profile alignment reviewed by AI.").slice(0, 220);
      }
      if (!Object.keys(scores).length) throw new Error("No usable job scores were returned.");
      setAiScores(current => ({ ...current, ...scores }));
      setAiReasons(current => ({ ...current, ...reasons }));
      setSelected(candidates.filter(job => (scores[job.id] ?? scoreJob(job, profile)) >= 68).map(job => job.id));
      notify("AI ranked " + Object.keys(scores).length + " roles using your profile context.");
    } catch (error) { notify(error instanceof Error ? error.message : "AI ranking failed."); }
    finally { setAiRanking(false); }
  }

  async function uploadResume(file?: File) {
    if (!file) return;
    if (!/\.(pdf|docx)$/i.test(file.name)) { notify("Upload a PDF or DOCX resume."); return; }
    if (file.size > 10 * 1024 * 1024) { notify("Resume file must be 10 MB or smaller."); return; }
    setResumeUploadBusy(true);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      let binary = "";
      for (let offset = 0; offset < bytes.length; offset += 0x8000) binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
      const data = await agentRequest("/profile/resume", "POST", { fileName: file.name, contentBase64: btoa(binary) });
      setResumeFilePath(data.path);
      setResumeFileName(file.name);
      if (typeof data.extractedText === "string" && data.extractedText.trim()) {
        const extracted = extractResumeFacts(data.extractedText);
        setProfile(current => {
          const merged = { ...current, resumeText: data.extractedText.slice(0, 30000) };
          (Object.keys(extracted) as (keyof CandidateProfile)[]).forEach(key => {
            const value = extracted[key];
            if (typeof value === "string" && value.trim() && !String(current[key] || "").trim()) {
              (merged as unknown as Record<string, string>)[key] = value;
            }
          });
          return merged;
        });
        setJobs([]);
        setResumeSearchPending(true);
      }
      localStorage.setItem("aiapply.resume.path", data.path);
      localStorage.setItem("aiapply.resume.name", file.name);
      notify("Resume extracted locally. Searching for matching roles now.");
      if (typeof data.extractedText === "string" && data.extractedText.trim()) void searchJobs();
    } catch (error) { notify(error instanceof Error ? error.message : "Resume upload failed. Check the local engine connection."); }
    finally { setResumeUploadBusy(false); }
  }
  async function startBatch(mode: "selected" | "all-relevant" = "selected") {
    if (!profile.fullName || !profile.email || !profile.resumeText) { setView("profile"); notify("Complete your name, email and resume before starting Auto-Apply."); return; }
    if (!agentToken) { setView("profile"); notify("Connect the local browser engine before starting Auto-Apply."); return; }
    const relevantJobs = rankedJobs.filter(job => getMatchScore(job) >= 68 && !apps.some(app => app.job.id === job.id && ["applied", "interview", "offer"].includes(app.status)));
    const targets = mode === "all-relevant"
      ? relevantJobs.slice(0, 100).map(job => ({ job }))
      : queue.filter(app => selected.length === 0 || selected.includes(app.job.id)).slice(0, 100);
    if (!targets.length) { notify(mode === "all-relevant" ? "No unsubmitted roles currently meet the 68% resume-match threshold. Refresh job sources to find more." : "Add roles to the queue first."); return; }
    const remainder = mode === "all-relevant" ? Math.max(0, relevantJobs.length - targets.length) : 0;
    const approved = window.confirm(
      (mode === "all-relevant" ? "Apply to ALL " + relevantJobs.length + " roles currently matching your resume (68%+)? " : "Start Auto-Apply for " + targets.length + " selected roles? ") +
      (remainder ? targets.length + " will run in this batch; " + remainder + " additional matches remain for the next batch. " : "") +
      "AIapply will fill supported employer forms using your verified profile. Unknown screening, legal, eligibility, CAPTCHA and unsupported forms will pause for your review. Only employer-confirmed submissions count as applied."
    );
    if (!approved) return;
    if (mode === "all-relevant") {
      const additions = targets.filter(item => !apps.some(app => app.job.id === item.job.id)).map(({job}) => ({ id: makeId(), job, status: "saved" as const, createdAt: new Date().toISOString(), notes: "Matched against the uploaded resume." }));
      setApps(current => [...additions, ...current]);
      setSelected(targets.map(item => item.job.id));
    }
    setBatchBusy(true);
    try {
      const data = await agentRequest("/apply/batch/start", "POST", { jobs: targets.map(app => app.job), profile: { ...profile, resumeFilePath }, authorization: "user-approved-batch" });
      setBatch({ id: data.id, state: data.state, total: data.total, completed: 0, results: [], current: "" } as BatchState);
      setView("autopilot");
      notify("Auto-Apply started for " + targets.length + " resume-matched roles. Live employer results will appear below.");
    } catch (error) { notify(error instanceof Error ? error.message : "Could not start Auto-Apply."); }
    finally { setBatchBusy(false); }
  }
  async function pauseBatch() {
    if (!batch?.id) return;
    try { await agentRequest("/apply/batch/stop", "POST", { id: batch.id }); notify("Pause requested. The current employer page will be left open."); }
    catch (error) { notify(error instanceof Error ? error.message : "Could not pause the run."); }
  }
  useEffect(() => {
    if (!batch?.id || !["running", "pausing"].includes(batch.state)) return;
    let alive = true;
    const poll = async () => {
      try {
        const data = await agentRequest("/apply/batch/status?id=" + encodeURIComponent(batch.id));
        if (!alive) return;
        setBatch(data);
        if (data.results?.length) {
          const byJob = new Map<string, BatchResult>(data.results.map((result: BatchResult) => [result.jobId, result]));
          setApps(current => current.map(app => {
            const result = byJob.get(app.job.id);
            if (!result) return app;
            const status = result.status === "applied" ? "applied" : result.status === "needs_review" ? "prepared" : app.status;
            return { ...app, status, updatedAt: new Date().toISOString(), notes: result.message || app.notes, confirmation: result.status === "applied" ? result.message : app.confirmation };
          }));
        }
      } catch { /* A transient poll failure should not kill the run. */ }
    };
    poll();
    const timer = window.setInterval(poll, 1800);
    return () => { alive = false; window.clearInterval(timer); };
  }, [batch?.id, batch?.state]);

  async function signIn() {
    if (!supabase) { notify("Enter the Supabase project URL and publishable key first."); return; }
    if (!email.includes("@")) { notify("Enter a valid email address."); return; }
    setCloudBusy(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.origin } });
      if (error) throw error;
      notify("Magic link sent. Open it on this device to connect your workspace.");
    } catch (error) { notify(error instanceof Error ? error.message : "Sign-in failed."); }
    finally { setCloudBusy(false); }
  }
  async function signOut() {
    if (supabase) await supabase.auth.signOut();
    setUser(null); setCloudReady(false); notify("Signed out. Local workspace remains available.");
  }
  function removeApp(id: string) {
    const app = apps.find(item => item.id === id);
    setApps(current => current.filter(item => item.id !== id));
    if (app) setSaved(current => current.filter(item => item.id !== app.job.id));
  }

  const nav = [
    { id: "overview" as View, label: "Overview", icon: LayoutDashboard },
    { id: "discover" as View, label: "Discover jobs", icon: Compass },
    { id: "autopilot" as View, label: "Auto-Apply", icon: Zap },
    { id: "activity" as View, label: "Applications", icon: Activity },
    { id: "profile" as View, label: "Profile & engine", icon: Settings2 }
  ];
  const title: Record<View, [string, string]> = {
    overview: ["Make every", "application count."],
    discover: ["Find your next", "opportunity."],
    autopilot: ["Let the engine", "do the work."],
    activity: ["Every submission,", "accounted for."],
    profile: ["Your profile.", "Your rules."]
  };

  function JobCard({ job, index }: { job: Job; index: number }) {
    const inQueue = queue.some(app => app.job.id === job.id);
    const score = getMatchScore(job);
    return <article className="opportunity-card" style={{ animationDelay: (index % 12) * 35 + "ms" }}>
      <div className="opportunity-top">
        <span className="company-monogram">{job.company.slice(0, 1).toUpperCase()}</span>
        <div className="opportunity-company"><strong>{job.company}</strong><small>{job.source} <span>·</span> {cleanDate(job.postedAt)}</small></div>
        <span className="match-score" title={aiReasons[job.id] || "Profile alignment estimate. Not a hiring probability."}><b>{score}</b><small>{aiScores[job.id] !== undefined ? "AI match" : "match"}</small></span>
      </div>
      <h3>{job.title}</h3>
      <div className="opportunity-meta"><span><Globe2 size={13}/>{job.location}</span>{job.employmentType && <span>{job.employmentType}</span>}{job.salary && <span>{job.salary}</span>}</div>
      <p>{job.description ? job.description.slice(0, 180) + (job.description.length > 180 ? "…" : "") : "Open the original listing to review the full role details."}</p>
      <div className="opportunity-footer">
        <a href={job.url} target="_blank" rel="noreferrer">Employer listing <ArrowUpRight size={13}/></a>
        <a className="employer-apply-link" href={job.applyUrl || job.url} target="_blank" rel="noreferrer">Apply on employer site <ArrowUpRight size={13}/></a>
        <button className={inQueue ? "queue-added" : "queue-add"} onClick={() => addToQueue(job)} disabled={inQueue}>{inQueue ? <><Check size={14}/> In queue</> : <><Plus size={14}/> Add to queue</>}</button>
      </div>
    </article>;
  }

  return <div className="app-frame">
    <aside className={"sidebar " + (mobileNavOpen ? "sidebar-open" : "")}>
      <button className="brand-lockup" onClick={() => { setView("overview"); setMobileNavOpen(false); }}>
        <span className="brand-symbol"><span/></span><span className="brand-name">aiapply<span>.</span></span>
      </button>
      <div className="sidebar-kicker">APPLICATION INTELLIGENCE</div>
      <nav className="side-nav" aria-label="Primary navigation">
        {nav.map((item, index) => <button key={item.id} className={view === item.id ? "side-link active" : "side-link"} onClick={() => { setView(item.id); setMobileNavOpen(false); }}>
          <item.icon size={17}/><span>{item.label}</span>{item.id === "autopilot" && queue.length > 0 && <i>{queue.length}</i>}
          {view === item.id && <span className="nav-indicator"/>}
        </button>)}
      </nav>
      <div className="sidebar-bottom">
        <div className="engine-card">
          <div className="engine-card-top"><span className={agentState === "online" ? "engine-dot live" : "engine-dot"}/><span>{agentState === "online" ? "ENGINE ONLINE" : "ENGINE OFFLINE"}</span><span className="engine-pulse"/></div>
          <p>{agentState === "online" ? "Ready to process your queue." : "Connect your local browser to start applying."}</p>
          <button onClick={() => setView("profile")}>Engine settings <ArrowUpRight size={12}/></button>
        </div>
        <button className="sidebar-user" onClick={() => setView("profile")}>
          <span className="user-avatar">{profile.fullName ? profile.fullName.trim().slice(0, 1).toUpperCase() : "A"}</span>
          <span><strong>{profile.fullName || "Your workspace"}</strong><small>{user ? user.email : "Local profile"}</small></span>
          <ChevronDown size={15}/>
        </button>
      </div>
    </aside>

    <main className="main-stage">
      <header className="topbar">
        <button className="mobile-menu" onClick={() => setMobileNavOpen(value => !value)} aria-label="Toggle navigation"><Command size={18}/></button>
        <div className="topbar-crumb"><span>AIAPPLY</span><i>/</i>{nav.find(item => item.id === view)?.label.toUpperCase()}</div>
        <div className="topbar-actions">
          <span className="system-status"><i className={agentState === "online" ? "live" : ""}/>{agentState === "online" ? "Local engine connected" : "Local engine idle"}</span>
          <button className="theme-toggle" onClick={() => setTheme(theme === "dark" ? "light" : "dark")} aria-label="Toggle theme">{theme === "dark" ? <Sun size={16}/> : <Moon size={16}/>}</button>
          <button className="topbar-avatar" onClick={() => setView("profile")}>{profile.fullName ? profile.fullName.slice(0, 1).toUpperCase() : "A"}</button>
        </div>
      </header>

      <div className="page-content">
        <section className="page-heading">
          <div><span className="eyebrow"><span className="eyebrow-line"/> CAREER AUTOMATION / 01</span><h1>{title[view][0]} <span className="heading-accent">{title[view][1]}</span></h1></div>
          <div className="heading-date">{new Date().toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}<span>YOUR NEXT MOVE STARTS HERE</span></div>
        </section>

        {view === "overview" && <div className="content-stack">
          <section className="hero-panel">
            <div className="hero-copy">
              <span className="hero-overline">YOUR JOB SEARCH, CONNECTED TO REAL EMPLOYERS</span>
              <h2>Less searching.<br/><em>More submitting.</em></h2>
              <p>AI that finds roles built around your experience, completes the repetitive work, and keeps every application moving.</p>
              <div className="hero-actions"><button className="button button-lime" onClick={() => setView("discover")}><Compass size={16}/> Discover opportunities <ArrowRight size={15}/></button><button className="button button-ghost" onClick={() => setView("autopilot")}>Open Auto-Apply <ArrowUpRight size={15}/></button></div>
              <div className="hero-proof"><span><ShieldCheck size={14}/> Profile-led matching</span><span><LockKeyhole size={14}/> Local browser control</span><span><BadgeCheck size={14}/> Verified submissions</span></div>
            </div>
            <div className="source-coverage">
              <div className="source-coverage-head">
                <span>LIVE JOB SOURCES</span>
                <span className="source-live"><i/> CONNECTED FEEDS</span>
              </div>
              <div className="source-coverage-title">Real openings.<br/><em>Original employer links.</em></div>
              <p>Search public job feeds, then follow each result back to the employer's listing and application portal.</p>
              <div className="source-name-grid">
                <span>Himalayas</span><span>Remotive</span><span>Jobicy</span>
                <span>Arbeitnow</span><span>Remote OK</span><span>Adzuna*</span>
              </div>
              <div className="source-ats-line">EMPLOYER ATS: GREENHOUSE · LEVER · ASHBY · WORKABLE · WORKDAY</div>
              <small>*Adzuna requires your own API credentials. Feed coverage varies by location and provider.</small>
            </div>
          </section>

          <section className="metric-grid">
            <div className="metric-card"><span>IN YOUR QUEUE</span><strong>{String(counts.queued).padStart(2, "0")}</strong><small><span className="metric-marker lime"/> Ready for automation</small></div>
            <div className="metric-card"><span>SUBMITTED</span><strong>{String(counts.applied).padStart(2, "0")}</strong><small><span className="metric-marker blue"/> Confirmed by employer</small></div>
            <div className="metric-card"><span>NEEDS YOUR INPUT</span><strong>{String(counts.review).padStart(2, "0")}</strong><small><span className="metric-marker amber"/> Paused safely</small></div>
            <div className="metric-card"><span>RESPONSES</span><strong>{String(counts.responses).padStart(2, "0")}</strong><small><span className="metric-marker violet"/> Employer activity</small></div>
          </section>

          <section className="overview-grid">
            <div className="panel recent-panel">
              <div className="panel-heading"><div><span className="eyebrow">YOUR PIPELINE</span><h2>Recent applications</h2></div><button className="inline-action" onClick={() => setView("activity")}>View all <ArrowUpRight size={14}/></button></div>
              {apps.length ? <div className="activity-list">{apps.slice(0, 5).map(app => <div className="activity-row" key={app.id}><span className="activity-logo">{app.job.company.slice(0, 1)}</span><span className="activity-copy"><strong>{app.job.title}</strong><small>{app.job.company} · {cleanDate(app.updatedAt || app.createdAt)}</small></span><span className={"status-tag status-" + app.status}>{statusName(app.status)}</span></div>)}</div> : <div className="empty-state"><div className="empty-orbit"><BriefcaseBusiness size={22}/></div><strong>Your next application starts here.</strong><span>Search the live feeds and add relevant roles to your queue.</span><button className="inline-action" onClick={() => setView("discover")}>Find opportunities <ArrowRight size={14}/></button></div>}
            </div>
            <aside className="panel setup-panel">
              <div className="panel-heading"><div><span className="eyebrow">ENGINE READINESS</span><h2>Set up once.</h2></div><span className="readiness-ring">{Math.round(([Boolean(profile.fullName), Boolean(profile.email), Boolean(profile.resumeText), Boolean(agentToken)].filter(Boolean).length / 4) * 100)}%</span></div>
              <div className="readiness-track"><span style={{ width: ([Boolean(profile.fullName), Boolean(profile.email), Boolean(profile.resumeText), Boolean(agentToken)].filter(Boolean).length / 4) * 100 + "%" }}/></div>
              {[
                { label: "Candidate identity", done: Boolean(profile.fullName && profile.email), note: "Name and email" },
                { label: "Resume context", done: Boolean(profile.resumeText), note: "Grounded application facts" },
                { label: "Browser engine", done: Boolean(agentToken), note: "Local form automation" },
                { label: "Cloud workspace", done: Boolean(user), note: "Sync across devices" }
              ].map((item, index) => <div className="readiness-item" key={item.label}><span className={item.done ? "readiness-check done" : "readiness-check"}>{item.done ? <Check size={12}/> : index + 1}</span><span><strong>{item.label}</strong><small>{item.done ? "Ready" : item.note}</small></span><i>{item.done ? "READY" : "SET UP"}</i></div>)}
              <button className="button button-outline full-button" onClick={() => setView("profile")}>Complete setup <ArrowRight size={14}/></button>
            </aside>
          </section>
        </div>}

        {view === "discover" && <div className="content-stack">
          <section className="search-panel panel">
            <div className="panel-heading"><div><span className="eyebrow">MULTI-SOURCE JOB INTELLIGENCE</span><h2>Search once. Scan everywhere.</h2><p>Public job feeds plus employer career pages. Your profile ranks the results.</p></div><span className="feed-count"><Globe2 size={14}/> 5+ SOURCES</span></div>
            <div className="search-controls">
              <label className="search-input"><span>ROLE / SKILL / KEYWORD</span><div><Search size={17}/><input value={query} onChange={event => setQuery(event.target.value)} onKeyDown={event => { if (event.key === "Enter") searchJobs(); }} placeholder="Machine learning engineer, data analyst…"/></div></label>
              <label><span>LOCATION</span><input value={location} onChange={event => setLocation(event.target.value)} onKeyDown={event => { if (event.key === "Enter") searchJobs(); }} placeholder="India, remote, worldwide"/></label>
              <button className="button button-lime search-button" onClick={searchJobs} disabled={loading}>{loading ? <LoaderCircle className="spin" size={17}/> : <Search size={17}/>} Find roles</button>
            </div>
            <div className="search-filters">
              <label><span>LEVEL</span><select value={level} onChange={event => setLevel(event.target.value)}><option value="any">Any level</option><option value="intern">Internship</option><option value="entry-level">Entry level</option><option value="mid-level">Mid-level</option></select></label>
              <label><span>EMPLOYMENT</span><select value={employment} onChange={event => setEmployment(event.target.value)}><option value="any">Any type</option><option value="intern">Internship</option><option value="full time">Full-time</option><option value="part time">Part-time</option><option value="contract">Contract</option></select></label>
              <label className="check-filter"><input type="checkbox" checked={remoteOnly} onChange={event => setRemoteOnly(event.target.checked)}/><span>Remote only</span></label>
              <button className="filter-trigger" onClick={() => setCompanyBoardsOpen(value => !value)}><Filter size={14}/> Company boards <ChevronDown size={13}/></button>
            </div>
            {companyBoardsOpen && <label className="boards-field"><span>OPTIONAL ATS / CAREER PAGE URLS — ONE PER LINE</span><textarea value={sources} onChange={event => setSources(event.target.value)} placeholder="Paste supported Greenhouse, Lever, Ashby, Workable or Workday board URLs."/></label>}
          </section>
          <div className="results-toolbar"><div><span className="eyebrow">DISCOVERY RESULTS</span><h2>{jobs.length ? jobs.length + " opportunities found" : "Your next opportunity is out there."}</h2><p>{jobs.length ? "Ranked using your profile context. Select the roles you want the engine to process." : "Search global feeds without pasting a single source URL."}{lastRefreshed ? " · Updated " + new Date(lastRefreshed).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) + " · Auto-refresh 60s" : ""}</p></div><div className="results-toolbar-actions"><button className="button button-outline" onClick={searchJobs} disabled={loading}><RefreshCw size={14}/> Refresh</button>{jobs.length > 0 && <button className="button button-outline" onClick={rankWithAI} disabled={aiRanking}>{aiRanking ? "Ranking…" : "Rank 30 roles"}</button>}{jobs.length > 0 && <button className="button button-lime" onClick={addRecommendedToQueue}>Build apply queue <ArrowRight size={14}/></button>}</div></div>
          {errors.length > 0 && <div className="feed-errors"><strong>Some feeds were unavailable.</strong>{errors.map(item => <p key={item.source}>{item.source}: {item.error}</p>)}</div>}
          {loading ? <div className="loading-panel"><span className="loading-orbit"><LoaderCircle size={24}/></span><strong>Scanning live job sources</strong><small>Collecting, normalising and ranking fresh listings…</small></div> : jobs.length ? <div className="opportunity-grid">{rankedJobs.map((job, index) => <JobCard key={job.id} job={job} index={index}/>)}</div> : <div className="empty-state empty-large"><div className="empty-orbit"><Compass size={23}/></div><strong>Nothing loaded yet.</strong><span>Search across the connected public feeds to start building your shortlist.</span><button className="button button-lime" onClick={searchJobs}><Search size={15}/> Search jobs</button></div>}
          <p className="feed-disclaimer">Listings remain linked to their original sources. Availability and application requirements are verified on the employer's page.</p>
        </div>}

        {view === "autopilot" && <div className="content-stack">
          <section className="autopilot-intro">
            <div className="autopilot-intro-copy">
              <span className="eyebrow"><span className="eyebrow-line"/> RESUME-LED APPLICATION AUTOMATION</span>
              <h2>Stop applying.<br/>Start <span>interviewing.</span></h2>
              <p>AutoApply finds roles that fit your experience, fills employer forms with details from your resume, and sends the applications you approve.</p>
              <div className="autopilot-intro-actions"><button className="button button-lime" onClick={() => setView("discover")}><Compass size={15}/> Find matching roles</button><span><LockKeyhole size={14}/> Resume stays on your device</span></div>
            </div>
            <div className="application-preview-card">
              <div className="application-preview-head"><span><i/> {batch?.state === "running" ? "Applying for you" : "Your application pipeline"}</span><small>{agentState === "online" ? "ENGINE ONLINE" : "LOCAL ENGINE"}</small></div>
              <div className="application-preview-total"><strong>{counts.applied}</strong><span>verified applications sent</span><b>{counts.review} need review</b></div>
              <div className="application-preview-list">
                {apps.slice(0,3).length ? apps.slice(0,3).map(app => <div className="application-preview-row" key={app.id}><span className="application-preview-logo">{app.job.company.slice(0,1).toUpperCase()}</span><span><strong>{app.job.title}</strong><small>{app.job.company} · {app.job.location}</small></span><em className={"preview-status preview-" + app.status}>{statusName(app.status)}</em></div>) : <div className="application-preview-empty"><BriefcaseBusiness size={19}/><span>Your matched roles will appear here after you build a queue.</span></div>}
                {apps.find(app => app.status === "interview") && <div className="application-interview-note"><span><BadgeCheck size={16}/></span><div><strong>Interview activity</strong><small>{apps.find(app => app.status === "interview")?.job.company} · Update your application stage when an employer replies</small></div></div>}
              </div>
              <div className="application-preview-foot"><span><Search size={14}/> It finds roles</span><span><ArrowUpRight size={14}/> It applies for you</span><span><Check size={14}/> You track every result</span></div>
            </div>
          </section>
          <section className="panel queue-panel">
            <div className="panel-heading"><div><span className="eyebrow">APPLICATION QUEUE</span><h2>Ready for Auto-Apply</h2><p>Resume-matched roles are prefilled from your verified profile. Review the queue, then approve each batch. Up to 100 per run.</p></div><div className="queue-heading-actions"><button className="inline-action" onClick={() => setSelected(queue.map(app => app.job.id))}>Select all</button><button className="inline-action" onClick={() => setSelected([])}>Clear</button></div></div>
            {queue.length ? <div className="queue-list">{queue.map(app => <label className="queue-row" key={app.id}><input type="checkbox" checked={selected.length === 0 || selected.includes(app.job.id)} onChange={() => toggleSelected(app.job.id)}/><span className="queue-logo">{app.job.company.slice(0, 1)}</span><span className="queue-job"><strong>{app.job.title}</strong><small>{app.job.company} · {app.job.location}</small></span><span className="queue-match">{getMatchScore(app.job)}% <small>match</small></span><button type="button" className="remove-queue" onClick={event => { event.preventDefault(); removeApp(app.id); }}> <X size={15}/></button></label>)}</div> : <div className="empty-state"><div className="empty-orbit"><Zap size={22}/></div><strong>Your queue is clear.</strong><span>Add roles from Discover jobs. The engine will process the selected opportunities.</span><button className="inline-action" onClick={() => setView("discover")}>Discover jobs <ArrowRight size={14}/></button></div>}
            <div className="queue-bottom"><div><span className="queue-safe"><ShieldCheck size={15}/> SAFE SUBMISSION RULES</span><small>No fabricated answers · No CAPTCHA bypass · No guessed declarations</small></div><div className="run-actions"><button className="button button-outline run-selected" onClick={() => startBatch("selected")} disabled={batchBusy || !queue.length || batch?.state === "running"}>{batchBusy ? <LoaderCircle className="spin" size={16}/> : <Play size={15}/>} Apply selected</button><button className="button button-lime run-button" onClick={() => startBatch("all-relevant")} disabled={batchBusy || !profile.resumeText || !rankedJobs.some(job => getMatchScore(job) >= 68) || batch?.state === "running"}><Zap size={16}/> Apply all resume matches <ArrowRight size={15}/></button></div></div>
          </section>
          {batch && <section className="panel run-panel">
            <div className="panel-heading"><div><span className="eyebrow">LIVE AUTOMATION SESSION</span><h2>{batch.state === "running" ? "The engine is working." : batch.state === "completed" ? "Run completed." : batch.state === "paused" ? "Run paused." : "Run summary."}</h2><p>{batch.current || "Processing the selected applications."}</p></div><span className={"run-state state-" + batch.state}>{batch.state.toUpperCase()}</span></div>
            <div className="agent-session-visual"><div className="agent-session-orbit"><span className="agent-orbit-core"><Zap size={19}/></span><i/><i/><i/></div><div className="agent-session-copy"><span className="agent-session-label"><i/> LIVE AGENT SESSION</span><strong>{batch.current ? "Working on " + batch.current : batch.state === "completed" ? "Batch processing complete" : "Preparing the next employer"}</strong><small>{batch.state === "running" ? "Local browser companion is processing the active employer page. Results update from the companion, not a simulated animation." : "Session state is reported by your local browser companion."}</small></div><div className="agent-session-count"><strong>{batch.total ? Math.round(batch.completed / batch.total * 100) : 0}%</strong><small>complete</small></div></div>
            <div className="run-progress"><div><strong>{batch.completed}</strong><span> / {batch.total} PROCESSED</span></div><div className="progress-track"><span style={{ width: (batch.total ? batch.completed / batch.total * 100 : 0) + "%" }}/></div></div>
            <div className="agent-conversation" aria-live="polite"><div className="agent-conversation-head"><span>SESSION ACTIVITY</span><small>{batch.results.length} employer results received</small></div>{batch.current && <div className="agent-message agent-message-live"><span className="agent-message-icon"><Activity size={14}/></span><div><strong>Processing employer application</strong><p>{batch.current}</p><small>Current task · waiting for verified result</small></div><span className="agent-thinking"><i/><i/><i/></span></div>}{batch.results.slice().reverse().map(result => <div className="agent-message" key={result.id}><span className={"agent-message-icon result-icon-" + result.status}><Check size={14}/></span><div><strong>{result.status === "applied" ? "Employer submission confirmed" : result.status === "needs_review" ? "Your review is needed" : result.status === "skipped" ? "Role skipped" : "Application could not be completed"}</strong><p>{result.title} · {result.company}</p><small>{result.message || result.status}</small></div><b>{result.status.replace("_", " ").toUpperCase()}</b></div>)}{!batch.results.length && !batch.current && <div className="agent-message agent-message-empty"><span className="agent-message-icon"><Activity size={14}/></span><div><strong>Waiting for the first employer result</strong><p>As soon as the companion reports a result, it will appear here.</p></div></div>}</div>
            {batch.state === "running" && <button className="button button-outline" onClick={pauseBatch}><Pause size={14}/> Pause after current role</button>}
          </section>}
          <div className="automation-note"><ShieldCheck size={17}/><span><strong>Your browser. Your identity. Your approval.</strong> The local engine runs on your computer. It only submits supported forms after the batch confirmation; required unknown answers, CAPTCHA, legal declarations and unsupported ATS pages pause for you.</span></div>
        </div>}

        {view === "activity" && <div className="content-stack">
          <div className="results-toolbar"><div><span className="eyebrow">SUBMISSION HISTORY</span><h2>{apps.length} opportunities in your pipeline</h2><p>Every role has a source, an application state and a record of what happened.</p></div><button className="button button-lime" onClick={() => setView("discover")}><Plus size={15}/> Find more jobs</button></div>
          <div className="activity-filters">{["all", "saved", "prepared", "applied", "interview", "offer", "rejected"].map(stage => <button key={stage} className={filter === stage ? "active" : ""} onClick={() => setFilter(stage)}>{stage === "all" ? "All activity" : statusName(stage as TrackedApplication["status"])}<span>{stage === "all" ? apps.length : apps.filter(app => app.status === stage).length}</span></button>)}</div>
          {apps.filter(app => filter === "all" || app.status === filter).length ? <div className="panel activity-table">{apps.filter(app => filter === "all" || app.status === filter).map(app => <div className="table-row" key={app.id}><span className="activity-logo">{app.job.company.slice(0, 1)}</span><span className="table-role"><strong>{app.job.title}</strong><small>{app.job.company} · {app.job.location}</small></span><span className={"status-tag status-" + app.status}>{statusName(app.status)}</span><span className="table-date">{cleanDate(app.updatedAt || app.createdAt)}</span><label className="status-select"><span className="sr-only">Application status</span><select value={app.status} onChange={event => updateStatus(app.id, event.target.value as TrackedApplication["status"])}>{["saved", "prepared", "applied", "interview", "offer", "rejected"].map(stage => <option key={stage} value={stage}>{statusName(stage as TrackedApplication["status"])}</option>)}</select></label><button className="remove-queue" onClick={() => removeApp(app.id)} aria-label={"Remove " + app.job.title}><Trash2 size={15}/></button></div>)}</div> : <div className="empty-state"><div className="empty-orbit"><Activity size={22}/></div><strong>No activity in this stage.</strong><span>Your application history will appear here.</span></div>}
        </div>}

        {view === "profile" && <div className="content-stack profile-layout">
          <section className="panel profile-panel">
            <div className="panel-heading"><div><span className="eyebrow">01 / CANDIDATE IDENTITY</span><h2>One profile. Every application.</h2><p>Keep the information accurate. The automation engine never invents missing facts.</p></div><span className="profile-lock"><LockKeyhole size={15}/> PRIVATE</span></div>
            <div className="profile-form">
              <label><span>FULL NAME</span><input value={profile.fullName} onChange={event => updateProfile("fullName", event.target.value)} placeholder="Your full name"/></label>
              <label><span>EMAIL ADDRESS</span><input type="email" value={profile.email} onChange={event => updateProfile("email", event.target.value)} placeholder="you@example.com"/></label>
              <label><span>PHONE NUMBER</span><input value={profile.phone} onChange={event => updateProfile("phone", event.target.value)} placeholder="+91…"/></label>
              <label><span>LOCATION</span><input value={profile.location} onChange={event => updateProfile("location", event.target.value)} placeholder="City, country"/></label>
              <label className="span-all"><span>PROFESSIONAL HEADLINE</span><input value={profile.headline} onChange={event => updateProfile("headline", event.target.value)} placeholder="AI/ML student · Python developer · …"/></label>
              <label className="span-all"><span>SKILLS & TECHNOLOGIES</span><textarea value={profile.skills} onChange={event => updateProfile("skills", event.target.value)} placeholder="Python, PyTorch, SQL, React…"/></label>
              <label className="span-all"><span>WORK EXPERIENCE & PROJECTS</span><textarea value={profile.experience} onChange={event => updateProfile("experience", event.target.value)} placeholder="Verified roles, projects, responsibilities and outcomes…"/></label>
              <label className="span-all"><span>EDUCATION</span><textarea value={profile.education} onChange={event => updateProfile("education", event.target.value)} placeholder="Degree, institution, graduation year…"/></label>
              <label className="span-all"><span>LINKEDIN / GITHUB / PORTFOLIO</span><input value={profile.links} onChange={event => updateProfile("links", event.target.value)} placeholder="Public profile URLs"/></label>
              <label className="span-all"><span>RESUME TEXT / VERIFIED FACTS</span><textarea className="resume-textarea" value={profile.resumeText} onChange={event => updateProfile("resumeText", event.target.value)} placeholder="Paste your resume text. The engine uses this as its source of truth for application fields."/></label>
              <label className="span-all resume-upload"><span>RESUME FILE FOR EMPLOYER UPLOAD</span><div className="resume-file-control"><input type="file" accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={event => uploadResume(event.target.files?.[0])} disabled={resumeUploadBusy}/><span>{resumeUploadBusy ? "Saving to local engine…" : resumeFileName || "Choose a PDF or Word resume"}</span><button type="button" className="button button-outline" onClick={() => document.querySelector<HTMLInputElement>(".resume-file-control input")?.click()} disabled={resumeUploadBusy}>{resumeUploadBusy ? <LoaderCircle size={14} className="spin"/> : <Upload size={14}/>} {resumeFileName ? "Replace file" : "Upload resume"}</button></div><small>Stored on this computer and attached to supported application forms. It is not uploaded to cloud sync. Detected details are copied only into empty profile fields so your edits are never overwritten.</small>{profile.resumeText && <div className="resume-extract-summary"><strong><BadgeCheck size={14}/> Resume facts loaded</strong><span>{[profile.fullName,profile.email,profile.phone,profile.skills,profile.education,profile.experience,profile.links].filter(Boolean).length} profile sections populated · Review the fields above before applying.</span></div>}</label>
              <label><span>TARGET ROLES</span><input value={profile.targetRoles} onChange={event => updateProfile("targetRoles", event.target.value)} placeholder="AI/ML Intern, Data Analyst…"/></label>
              <label><span>PREFERRED LOCATIONS</span><input value={profile.preferredLocations} onChange={event => updateProfile("preferredLocations", event.target.value)} placeholder="Tamil Nadu, India, Remote"/></label>
              <label><span>MINIMUM SALARY (OPTIONAL)</span><input value={profile.minimumSalary} onChange={event => updateProfile("minimumSalary", event.target.value)} placeholder="₹…"/></label>
            </div>
          </section>
          <section className="panel engine-settings">
            <div className="panel-heading"><div><span className="eyebrow">02 / LOCAL AUTOMATION</span><h2>Connect your browser engine.</h2><p>Application sessions run on your own computer with a persistent browser profile.</p></div><span className={agentState === "online" ? "engine-chip connected" : "engine-chip"}>{agentState.toUpperCase()}</span></div>
            <div className="profile-form single-column">
              <label><span>LOCAL AGENT URL</span><input value={agentUrl} onChange={event => setAgentUrl(event.target.value)} placeholder="http://127.0.0.1:8787"/></label>
              <label><span>ACCESS TOKEN</span><input type="password" autoComplete="off" value={agentToken} onChange={event => setAgentToken(event.target.value)} placeholder="Paste the token from the local companion"/></label>
            </div>
            <div className="settings-actions"><button className="button button-outline" onClick={checkAgent}><RefreshCw size={14}/> Test connection</button><span className="subtle-note">Keep the companion terminal open while a run is active.</span></div>
          </section>
          <section className="panel cloud-settings">
            <div className="panel-heading"><div><span className="eyebrow">03 / CLOUD WORKSPACE</span><h2>Pick up where you left off.</h2><p>Secure per-account sync for your profile, queue and application history.</p></div><span className={user ? "engine-chip connected" : "engine-chip"}>{user ? "SYNCED ACCOUNT" : "LOCAL ONLY"}</span></div>
            <div className="profile-form single-column">
              <label><span>SUPABASE PROJECT URL</span><input value={cloud.url} onChange={event => setCloud(current => ({ ...current, url: event.target.value }))} placeholder="https://your-project.supabase.co"/></label>
              <label><span>PUBLISHABLE KEY</span><input value={cloud.key} onChange={event => setCloud(current => ({ ...current, key: event.target.value }))} placeholder="sb_publishable_…"/></label>
              <label><span>EMAIL FOR MAGIC LINK</span><input type="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="you@example.com"/></label>
            </div>
            <div className="settings-actions"><button className="button button-lime" onClick={signIn} disabled={cloudBusy || !supabase}>{cloudBusy ? <LoaderCircle className="spin" size={15}/> : <Cloud size={15}/>} Send sign-in link</button>{user && <button className="button button-outline" onClick={signOut}>Sign out</button>}<span className="subtle-note">{user ? "Signed in as " + user.email + (lastSynced ? " · Synced " + cleanDate(lastSynced) : "") : "No account required for local use."}</span></div>
          </section>
          <section className="panel provider-settings">
            <div className="panel-heading"><div><span className="eyebrow">04 / AI PROVIDER</span><h2>Application intelligence.</h2><p>Optional AI provider for evidence-based role ranking. When you choose AI rank, your profile facts and the first 30 job descriptions are sent to the selected provider; Ollama stays on your PC.</p></div><span className="profile-lock"><CircleHelp size={14}/> OPTIONAL</span></div>
            <div className="profile-form">
              <label><span>PROVIDER</span><select value={ai.provider} onChange={event => setAI(current => ({ ...current, provider: event.target.value, model: event.target.value === "ollama" ? "llama3.2" : current.model }))}><option value="openrouter">OpenRouter</option><option value="groq">Groq</option><option value="gemini">Gemini</option><option value="ollama">Local Ollama</option></select></label>
              <label><span>MODEL ID</span><input value={ai.model} onChange={event => setAI(current => ({ ...current, model: event.target.value }))} placeholder="Provider model identifier"/></label>
              <label className="span-all"><span>API KEY (SESSION ONLY)</span><input type="password" autoComplete="off" value={ai.apiKey} onChange={event => setAI(current => ({ ...current, apiKey: event.target.value }))} placeholder="Stored in this browser session only"/></label>
            </div>
          </section>
        </div>}
      </div>
      <footer className="footer-line"><span>AIAPPLY / APPLICATION INTELLIGENCE</span><span>LOCAL-FIRST AUTOMATION · {user ? "CLOUD SYNC ON" : "LOCAL WORKSPACE"}</span><a href="https://github.com/dekubakuko2007-arch/AIapply" target="_blank" rel="noreferrer">OPEN SOURCE <ArrowUpRight size={12}/></a></footer>
    </main>
    {notice && <div className="toast-message" role="status"><span><Check size={15}/></span>{notice}<button onClick={() => setNotice("")} aria-label="Dismiss"><X size={14}/></button></div>}
  </div>;
}

function SendIcon() {
  return <ArrowUpRight size={14}/>;
}
