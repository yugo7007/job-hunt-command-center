import { NextResponse } from "next/server";
import { resumeTemplate, type ResumeData } from "pdf-generator";
import { createAdminSupabaseClient } from "@/lib/server/supabase-admin";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const { supabase } = createAdminSupabaseClient();

    const { data: resumeRow, error } = await supabase
      .from("resumes")
      .select("id, tailored_content")
      .eq("id", params.id)
      .single();

    if (error || !resumeRow) {
      return new NextResponse("Resume not found.", { status: 404 });
    }

    const html = resumeTemplate(resumeRow.tailored_content as unknown as ResumeData);
    return new NextResponse(html, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load preview.";
    return new NextResponse(message, { status: 500 });
  }
}
