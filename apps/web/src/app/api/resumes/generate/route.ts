import { NextResponse } from "next/server";
import { ResumeTailor } from "ai-engine";
import { PDFGenerator, mergeTailoredResume } from "pdf-generator";
import {
  RESUMES_BUCKET,
  createAdminSupabaseClient,
  ensureResumesBucket,
  formatKnowledgeBaseContext,
  loadBaseResume,
  loadKnowledgeBaseResumes,
} from "@/lib/server/supabase-admin";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { jobId?: string };
    const jobId = body.jobId?.trim();
    if (!jobId) {
      return NextResponse.json({ error: "jobId is required." }, { status: 400 });
    }

    const geminiApiKey = process.env.GEMINI_API_KEY;
    if (!geminiApiKey) {
      return NextResponse.json(
        { error: "GEMINI_API_KEY is not configured in the server environment." },
        { status: 500 }
      );
    }

    const { supabase, hasServiceRole } = createAdminSupabaseClient();

    const { data: job, error: jobError } = await supabase
      .from("jobs")
      .select("id, title, company, location, description, match_score, status")
      .eq("id", jobId)
      .single();

    if (jobError || !job) {
      return NextResponse.json(
        { error: jobError?.message || "Job not found." },
        { status: 404 }
      );
    }

    const [baseResume, kbItems] = await Promise.all([
      loadBaseResume(supabase),
      hasServiceRole ? loadKnowledgeBaseResumes(supabase) : Promise.resolve([]),
    ]);

    const tailor = new ResumeTailor(geminiApiKey);
    const tailored = await tailor.tailorResume(
      baseResume,
      job.description || `${job.title} at ${job.company}`,
      job.title,
      job.company,
      formatKnowledgeBaseContext(kbItems)
    );

    const mergedResume = mergeTailoredResume(baseResume, tailored);
    const pdfBuffer = await new PDFGenerator().generateResumePDF(mergedResume);

    let storagePath: string | null = null;
    if (hasServiceRole) {
      await ensureResumesBucket(supabase);
      const pathKey = `tailored/${job.id}/${Date.now()}.pdf`;
      const { error: uploadError } = await supabase.storage
        .from(RESUMES_BUCKET)
        .upload(pathKey, pdfBuffer, {
          contentType: "application/pdf",
          upsert: true,
        });
      if (!uploadError) {
        storagePath = pathKey;
      } else {
        console.warn("[ResumeGenerate] Storage upload failed:", uploadError.message);
      }
    }

    const { data: insertedResume, error: insertError } = await supabase
      .from("resumes")
      .insert({
        job_id: job.id,
        tailored_content: mergedResume,
        pdf_storage_path: storagePath,
        changes_made: {
          keywordsAdded: tailored.keywordsAdded,
          changesSummary: tailored.changesSummary,
        },
      })
      .select(
        "id, job_id, tailored_content, pdf_storage_path, changes_made, created_at"
      )
      .single();

    if (insertError || !insertedResume) {
      return NextResponse.json(
        { error: insertError?.message || "Failed to save tailored resume." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        resume: {
          ...insertedResume,
          job: {
            id: job.id,
            title: job.title,
            company: job.company,
            location: job.location ?? "",
            match_score: job.match_score ?? 0,
            status: job.status,
          },
        },
      },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to generate resume.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
