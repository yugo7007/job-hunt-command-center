import { NextResponse } from "next/server";
import { PDFGenerator, type ResumeData } from "pdf-generator";
import {
  RESUMES_BUCKET,
  createAdminSupabaseClient,
} from "@/lib/server/supabase-admin";

export const runtime = "nodejs";

function safeFilename(input: string): string {
  return input
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 60);
}

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const { supabase } = createAdminSupabaseClient();

    const { data: resumeRow, error } = await supabase
      .from("resumes")
      .select("id, tailored_content, pdf_storage_path, jobs(title, company)")
      .eq("id", params.id)
      .single();

    if (error || !resumeRow) {
      return NextResponse.json({ error: "Resume not found." }, { status: 404 });
    }

    let pdfBuffer: Buffer | null = null;
    if (resumeRow.pdf_storage_path) {
      const { data: fileBlob, error: dlError } = await supabase.storage
        .from(RESUMES_BUCKET)
        .download(resumeRow.pdf_storage_path);
      if (!dlError && fileBlob) {
        pdfBuffer = Buffer.from(await fileBlob.arrayBuffer());
      }
    }

    if (!pdfBuffer) {
      pdfBuffer = await new PDFGenerator().generateResumePDF(
        resumeRow.tailored_content as unknown as ResumeData
      );
    }

    const jobInfo = Array.isArray(resumeRow.jobs)
      ? resumeRow.jobs[0]
      : resumeRow.jobs;
    const companyPart = jobInfo?.company ? safeFilename(jobInfo.company) : "Tailored";
    const titlePart = jobInfo?.title ? safeFilename(jobInfo.title) : "Resume";
    const filename = `Yuval_Goldner_${companyPart}_${titlePart}.pdf`;

    const url = new URL(request.url);
    const inline = url.searchParams.get("inline") === "1";

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${filename}"`,
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to render PDF.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
