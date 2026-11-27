-- ============================================
-- Job Hunt Command Center — Database Schema
-- ============================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE jobs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  company TEXT NOT NULL,
  location TEXT,
  description TEXT,
  source_url TEXT,
  source_name TEXT,
  match_score INTEGER DEFAULT 0,
  status TEXT DEFAULT 'new' CHECK (status IN ('new', 'reviewing', 'applied', 'interview', 'offer', 'rejected', 'dismissed')),
  job_hash TEXT UNIQUE,
  raw_data JSONB DEFAULT '{}',
  found_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_jobs_status ON jobs(status);
CREATE INDEX idx_jobs_match_score ON jobs(match_score DESC);
CREATE INDEX idx_jobs_hash ON jobs(job_hash);
CREATE INDEX idx_jobs_company ON jobs(company);
CREATE INDEX idx_jobs_found_at ON jobs(found_at DESC);

CREATE TABLE applications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  job_id UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  status TEXT DEFAULT 'applied' CHECK (status IN ('applied', 'interview', 'offer', 'rejected', 'withdrawn')),
  notes TEXT DEFAULT '',
  applied_at TIMESTAMPTZ DEFAULT NOW(),
  last_activity TIMESTAMPTZ DEFAULT NOW(),
  follow_up_date TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_applications_job ON applications(job_id);
CREATE INDEX idx_applications_status ON applications(status);
CREATE INDEX idx_applications_follow_up ON applications(follow_up_date);

CREATE TABLE resumes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  job_id UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  tailored_content JSONB NOT NULL DEFAULT '{}',
  pdf_storage_path TEXT,
  changes_made JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_resumes_job ON resumes(job_id);

CREATE TABLE email_threads (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  application_id UUID REFERENCES applications(id) ON DELETE SET NULL,
  gmail_thread_id TEXT,
  subject TEXT,
  last_message_preview TEXT,
  direction TEXT CHECK (direction IN ('inbound', 'outbound')),
  last_updated TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_email_threads_application ON email_threads(application_id);
CREATE INDEX idx_email_threads_gmail ON email_threads(gmail_thread_id);

CREATE TABLE target_companies (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  career_page_url TEXT,
  active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO target_companies (name, career_page_url) VALUES
  ('SolarEdge', 'https://www.solaredge.com/en/company/careers');

CREATE TABLE search_configs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  keywords TEXT[] DEFAULT '{}',
  locations TEXT[] DEFAULT '{}',
  seniority TEXT DEFAULT 'junior',
  active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO search_configs (keywords, locations, seniority) VALUES
  (
    ARRAY['System Engineer', 'RF Engineer', 'Embedded Systems Engineer', 'Board Design Engineer', 'PCB Design Engineer'],
    ARRAY['Tel Aviv', 'Herzliya', 'Kfar Saba', 'Rishon LeZion', 'Rehovot', 'Ness Ziona', 'Ashdod', 'Raanana', 'Petah Tikva', 'Netanya'],
    'junior'
  );

CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER jobs_updated_at BEFORE UPDATE ON jobs
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER applications_updated_at BEFORE UPDATE ON applications
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

ALTER TABLE jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE resumes ENABLE ROW LEVEL SECURITY;
ALTER TABLE email_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE target_companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE search_configs ENABLE ROW LEVEL SECURITY;

-- Single-user starter policy; tighten with auth.uid() when Supabase Auth is wired up
CREATE POLICY "Allow all" ON jobs FOR ALL USING (true);
CREATE POLICY "Allow all" ON applications FOR ALL USING (true);
CREATE POLICY "Allow all" ON resumes FOR ALL USING (true);
CREATE POLICY "Allow all" ON email_threads FOR ALL USING (true);
CREATE POLICY "Allow all" ON target_companies FOR ALL USING (true);
CREATE POLICY "Allow all" ON search_configs FOR ALL USING (true);
