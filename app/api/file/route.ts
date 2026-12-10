import fs from "node:fs";
import path from "node:path";
import { DOCS } from "@/lib/paths";

const TYPES: Record<string, string> = {
  ".pdf": "application/pdf",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".csv": "text/csv; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".png": "image/png",
  ".eml": "message/rfc822",
};

// Download one file from Job_Documents (and nowhere else).
export async function GET(req: Request) {
  const rel = new URL(req.url).searchParams.get("p") || "";
  const full = path.resolve(DOCS, rel);
  if (!full.startsWith(DOCS + path.sep) || !fs.existsSync(full) || !fs.statSync(full).isFile()) {
    return new Response("Not found", { status: 404 });
  }
  const ext = path.extname(full).toLowerCase();
  const inline = [".pdf", ".png", ".html", ".txt", ".md", ".csv"].includes(ext);
  return new Response(fs.readFileSync(full), {
    headers: {
      "Content-Type": TYPES[ext] || "application/octet-stream",
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${path.basename(full)}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
