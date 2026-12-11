import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { extractResume } from "@/lib/resume-parser";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: Request) {
  try {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) return NextResponse.json({ error: "Sign in before uploading a résumé." }, { status: 401 });

  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose a readable résumé file (PDF, DOCX, TXT, MD, RTF or HTML)." }, { status: 400 });
  if (file.size === 0 || file.size > 10 * 1024 * 1024) return NextResponse.json({ error: "The résumé must be between 1 byte and 10 MB." }, { status: 413 });

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-120);
  const extension = (safeName.match(/\\.[^.]+$/)?.[0] || "").toLowerCase();
  const mimeTypes: Record<string,string> = {
    ".pdf":"application/pdf",
    ".docx":"application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".txt":"text/plain", ".md":"text/markdown", ".rtf":"application/rtf",
    ".html":"text/html", ".htm":"text/html"
  };
  const mimeType = mimeTypes[extension];
  if (!mimeType) return NextResponse.json({ error: "Unsupported résumé format. Use PDF, DOCX, TXT, Markdown, RTF or HTML." }, { status: 415 });
  const buffer = Buffer.from(await file.arrayBuffer());

  let parsed: Awaited<ReturnType<typeof extractResume>>;
  try { parsed = await extractResume(buffer, extension); }
  catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Could not read this résumé." }, { status: 422 }); }

  const storagePath = user.id + "/" + crypto.randomUUID() + extension;
  const { error: uploadError } = await supabase.storage.from("resumes").upload(storagePath, buffer, { contentType: mimeType, upsert: false });
  if (uploadError) return NextResponse.json({ error: "Secure résumé storage failed: " + uploadError.message }, { status: 500 });

  const { data: document, error: insertError } = await supabase.from("resume_documents").insert({
    user_id: user.id, storage_path: storagePath, file_name: safeName, mime_type: mimeType,
    extracted_text: parsed.extractedText, extracted_profile: parsed.extractedProfile,
    missing_fields: parsed.missingFields, review_status: "needs_review"
  }).select("id,storage_path,file_name,created_at").single();
  if (insertError) {
    await supabase.storage.from("resumes").remove([storagePath]);
    return NextResponse.json({ error: "Résumé details could not be saved: " + insertError.message }, { status: 500 });
  }

  const { data: workspace } = await supabase.from("user_workspace").select("profile,applications,saved_jobs").eq("user_id", user.id).maybeSingle();
  const existingProfile = (workspace?.profile || {}) as Record<string, unknown>;
  const preservedProfile = Object.fromEntries(Object.entries(existingProfile).filter(([key, value]) => key !== "resumeText" && value !== null && value !== undefined && (typeof value !== "string" || value.trim().length > 0)));
  const mergedProfile = { ...parsed.extractedProfile, ...preservedProfile, email: user.email || String(existingProfile.email || parsed.extractedProfile.email || "") };
  const { error: workspaceError } = await supabase.from("user_workspace").upsert({
    user_id: user.id, profile: mergedProfile, applications: workspace?.applications || [], saved_jobs: workspace?.saved_jobs || [],
    resume_path: storagePath, resume_file_name: safeName, active_resume_id: document.id, updated_at: new Date().toISOString()
  }, { onConflict: "user_id" });
  if (workspaceError) {
    await supabase.from("resume_documents").delete().eq("id", document.id);
    await supabase.storage.from("resumes").remove([storagePath]);
    return NextResponse.json({ error: "Résumé was uploaded, but the profile could not be saved: " + workspaceError.message }, { status: 500 });
  }

  return NextResponse.json({
    resumeDocumentId: document.id, storagePath: document.storage_path, fileName: document.file_name,
    extractedText: parsed.extractedText, extractedProfile: parsed.extractedProfile,
    missingFields: parsed.missingFields, uploadedAt: document.created_at
  });
  } catch (error) {
    console.error("[resume-upload] processing failed:", error);
    const message = error instanceof Error ? error.message : "Résumé processing failed unexpectedly.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
