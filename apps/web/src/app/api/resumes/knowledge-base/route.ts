import { NextResponse } from "next/server";
import mammoth from "mammoth";
import {
  KNOWLEDGE_BASE_PREFIX,
  RESUMES_BUCKET,
  createAdminSupabaseClient,
  ensureResumesBucket,
  loadKnowledgeBaseResumes,
} from "@/lib/server/supabase-admin";

export const runtime = "nodejs";

function safeSlug(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

export async function GET() {
  try {
    const { supabase, hasServiceRole } = createAdminSupabaseClient();
    if (!hasServiceRole) {
      return NextResponse.json({ items: [] });
    }
    const items = await loadKnowledgeBaseResumes(supabase);
    return NextResponse.json({
      items: items.map((i) => ({
        name: i.name,
        path: i.path,
        label: i.label,
        charCount: i.text.length,
        uploadedAt: i.uploadedAt,
      })),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to list knowledge base.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { supabase, hasServiceRole } = createAdminSupabaseClient();
    if (!hasServiceRole) {
      return NextResponse.json(
        { error: "SUPABASE_SERVICE_ROLE_KEY is required to upload resume variants." },
        { status: 500 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const labelInput = String(formData.get("label") || "").trim();

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Please attach a .docx, .txt, .md, or .json file." }, { status: 400 });
    }

    const filename = file.name || "resume.docx";
    const lowerName = filename.toLowerCase();
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    let extractedText = "";
    if (lowerName.endsWith(".docx")) {
      const result = await mammoth.extractRawText({ buffer });
      extractedText = result.value.trim();
    } else if (
      lowerName.endsWith(".txt") ||
      lowerName.endsWith(".md") ||
      lowerName.endsWith(".json")
    ) {
      extractedText = buffer.toString("utf8").trim();
    } else {
      return NextResponse.json(
        { error: "Unsupported format. Please upload .docx, .txt, .md, or .json." },
        { status: 400 }
      );
    }

    if (!extractedText) {
      return NextResponse.json(
        { error: "No text could be extracted from that file." },
        { status: 400 }
      );
    }

    await ensureResumesBucket(supabase);
    const label = labelInput || filename.replace(/\.[^.]+$/, "");
    const storagePath = `${KNOWLEDGE_BASE_PREFIX}/${Date.now()}-${safeSlug(label) || "variant"}.json`;
    const uploadedAt = new Date().toISOString();

    const payload = JSON.stringify({
      label,
      filename,
      text: extractedText,
      uploadedAt,
    });

    const { error: uploadError } = await supabase.storage
      .from(RESUMES_BUCKET)
      .upload(storagePath, Buffer.from(payload, "utf8"), {
        contentType: "application/json",
        upsert: true,
      });

    if (uploadError) {
      return NextResponse.json({ error: uploadError.message }, { status: 500 });
    }

    return NextResponse.json(
      {
        item: {
          name: filename,
          path: storagePath,
          label,
          charCount: extractedText.length,
          uploadedAt,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to upload resume variant.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { supabase, hasServiceRole } = createAdminSupabaseClient();
    if (!hasServiceRole) {
      return NextResponse.json({ error: "Service role key required." }, { status: 500 });
    }

    const url = new URL(request.url);
    const targetPath = url.searchParams.get("path") || "";
    if (!targetPath.startsWith(`${KNOWLEDGE_BASE_PREFIX}/`)) {
      return NextResponse.json({ error: "Invalid path." }, { status: 400 });
    }

    const { error } = await supabase.storage.from(RESUMES_BUCKET).remove([targetPath]);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Delete failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
