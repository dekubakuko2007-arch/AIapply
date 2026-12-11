import mammoth from "mammoth";
import "pdf-parse/worker";
import { PDFParse } from "pdf-parse";

export type ResumeProfile = {
  fullName: string; email: string; phone: string; location: string; headline: string;
  skills: string; experience: string; education: string; links: string; summary: string; projects: string; certifications: string; languages: string; achievements: string;
};
const EMPTY: ResumeProfile = { fullName:"", email:"", phone:"", location:"", headline:"", skills:"", experience:"", education:"", links:"", summary:"", projects:"", certifications:"", languages:"", achievements:"" };
const HEADINGS = /^(professional\s+summary|summary|objective|skills(?:\s*&\s*technologies)?|technical\s+skills|programming\s+languages|core\s+competencies|core\s+skills|competencies|technologies|technical\s+expertise|technical\s+stack|tools|experience|work\s+history|work\s+experience|professional\s+experience|employment\s+history|internships|education|academic\s+background|qualifications|projects|certifications|achievements|languages|interests|references|contact|personal\s+details)(?:\s*[:\-].*)?$/i;

export const SUPPORTED_RESUME_EXTENSIONS = [".pdf", ".docx", ".txt", ".md", ".rtf", ".html", ".htm"] as const;

export async function extractResume(buffer: Buffer, extension: string) {
  let text = "";
  if (extension === ".pdf") {
    const parser = new PDFParse({ data: buffer });
    try {
      const parsed = await parser.getText();
      text = parsed.text || "";
    } finally {
      await parser.destroy();
    }
  } else if (extension === ".docx") {
    const parsed = await mammoth.extractRawText({ buffer });
    text = parsed.value || "";
  } else if ([".txt", ".md"].includes(extension)) {
    text = new TextDecoder("utf-8", { fatal: false }).decode(buffer);
  } else if (extension === ".rtf") {
    const raw = new TextDecoder("windows-1252").decode(buffer);
    text = raw.replace(/\\\\'[0-9a-f]{2}/gi, match => String.fromCharCode(parseInt(match.slice(2), 16)))
      .replace(/\\\\par[d]?\\b? ?/gi, "\\n").replace(/\\\\tab ?/gi, " ")
      .replace(/\\\\[a-z]+-?\\d* ?/gi, "").replace(/[{}]/g, "").replace(/\\\\\\\\/g, "\\\\");
  } else if ([".html", ".htm"].includes(extension)) {
    const html = new TextDecoder("utf-8", { fatal: false }).decode(buffer);
    text = html.replace(/<(script|style|noscript)\\b[^>]*>[\\s\\S]*?<\\/\\1>/gi, " ")
      .replace(/<\\/(p|div|li|h[1-6]|br|tr)>/gi, "\\n")
      .replace(/<[^>]+>/g, " ").replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&")
      .replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&quot;/gi, '"').replace(/&#39;/gi, "'");
  } else throw new Error("Unsupported file format. Use PDF, DOCX, TXT, Markdown, RTF or HTML.");
  text = text.replace(/\r/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, 40000);
  if (!text) throw new Error("No selectable text was found. This résumé may be a scanned image PDF. Upload a text-based PDF or DOCX so the profile can be extracted reliably.");

  const lines = text.split(/\n/).map(line => line.trim()).filter(Boolean);
  const headerLines = lines.slice(0, 14).flatMap(line => line.split(/\s+[|•·]\s+/).map(part => part.trim())).filter(Boolean);
  const header = headerLines.join(" | ");
  const section = (pattern: RegExp) => {
    const index = lines.findIndex(line => pattern.test(line));
    if (index < 0) return "";
    const heading = lines[index].match(pattern);
    const parts = heading?.[2]?.trim() ? [heading[2].trim()] : [];
    for (let i = index + 1; i < lines.length; i++) {
      if (HEADINGS.test(lines[i])) break;
      parts.push(lines[i]);
      if (parts.join("\n").length > 5000) break;
    }
    return parts.join("\n").trim().slice(0, 5000);
  };

  const email = (text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i) || [""])[0];
  const phoneMatch = header.match(/(?:phone|mobile|tel(?:ephone)?)[^\d+]{0,12}(\+?\d[\d\s().-]{7,}\d)/i) || header.match(/(?:\+91[\s.-]?)?[6-9]\d{9}\b/);
  const phone = (phoneMatch?.[1] || phoneMatch?.[0] || "").replace(/\s+/g, " ").trim();
  const excluded = /resume|curriculum|engineer|developer|student|intern|analyst|scientist|designer|manager|profile|summary|contact|email|phone|linkedin|github|portfolio|data|science|machine|learning|software|computer|technology|programming|full.?stack|cloud|security|network|system|technical|frontend|backend/i;
  const labelledName = (header.match(/(?:full\s*name|candidate\s*name|name)\s*[:\-]\s*([A-Za-z][A-Za-z.'-]*(?:\s+[A-Za-z][A-Za-z.'-]*){1,3})/i) || [])[1] || "";
  const fullName = labelledName || headerLines.find(line => {
    const words = line.split(/\s+/);
    return words.length >= 2 && words.length <= 4 && /^[A-Za-z][A-Za-z.'-]*(?:\s+[A-Za-z][A-Za-z.'-]*){1,3}$/.test(line) && !excluded.test(line);
  }) || "";
  const nameIndex = headerLines.findIndex(line => line === fullName || (labelledName && /^(?:full\s*name|candidate\s*name|name)\s*[:\-]/i.test(line)));
  const headline = (nameIndex >= 0 ? headerLines.slice(nameIndex + 1, nameIndex + 5) : headerLines.slice(0, 6)).find(line => line.length >= 5 && line.length <= 120 && /(engineer|developer|analyst|scientist|student|intern|designer|manager|specialist|researcher|consultant|professional)/i.test(line) && !/@|https?:\/\//i.test(line)) || "";
  const locationMatch = header.match(/(?:location|based\s+in|address)[^A-Za-z]{0,10}([A-Za-z][A-Za-z .'-]{2,50}(?:,\s*[A-Za-z][A-Za-z .'-]{2,40}){0,2})/i);
  const locationLine = headerLines.find(line => /^[A-Za-z][A-Za-z .'-]+,\s*[A-Za-z][A-Za-z .'-]+(?:,\s*[A-Za-z][A-Za-z .'-]+)?$/.test(line) && !excluded.test(line));
  const links = [...new Set((text.match(/https?:\/\/[^\s<>()]+/g) || []).filter(url => /linkedin\.com|github\.com|portfolio|personal/i.test(url)))].slice(0, 6).join("\n");
  const extracted: ResumeProfile = {
    fullName, email, phone, location: locationMatch?.[1]?.trim() || locationLine || "", headline,
    skills: section(/^(technical\s+skills|skills(?:\s*&\s*technologies)?|programming\s+languages|core\s+competencies|core\s+skills|competencies|technologies|technical\s+expertise|technical\s+stack|tools)\s*:?\s*(.*)$/i),
    experience: section(/^(professional\s+experience|work\s+experience|work\s+history|experience|employment\s+history|internships)\s*:?\s*(.*)$/i),
    education: section(/^(education|academic\s+background|qualifications)\s*:?\s*(.*)$/i),
    summary: section(/^(professional\s+summary|summary|objective|profile)\s*:?\s*(.*)$/i),
    projects: section(/^(projects|academic\s+projects|personal\s+projects)\s*:?\s*(.*)$/i),
    certifications: section(/^(certifications|certificates|licenses|licences)\s*:?\s*(.*)$/i),
    languages: section(/^(languages|language\s+proficiency)\s*:?\s*(.*)$/i),
    achievements: section(/^(achievements|awards|honors|honours)\s*:?\s*(.*)$/i),
    links
  };
  const missingFields = (["fullName","email","phone","location","headline","skills","experience","education"] as (keyof ResumeProfile)[]).filter(key => !extracted[key].trim());
  return { extractedText: text, extractedProfile: extracted, missingFields };
}
