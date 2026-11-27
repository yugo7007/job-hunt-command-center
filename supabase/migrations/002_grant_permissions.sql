-- ============================================
-- Grant table privileges to Supabase API roles
-- ============================================

GRANT USAGE ON SCHEMA public TO anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.jobs,
  public.applications,
  public.resumes,
  public.email_threads,
  public.target_companies,
  public.search_configs
TO anon, authenticated;

-- Ensure RLS policies also allow INSERT/UPDATE via WITH CHECK (true)
DROP POLICY IF EXISTS "Allow all" ON public.jobs;
DROP POLICY IF EXISTS "Allow all" ON public.applications;
DROP POLICY IF EXISTS "Allow all" ON public.resumes;
DROP POLICY IF EXISTS "Allow all" ON public.email_threads;
DROP POLICY IF EXISTS "Allow all" ON public.target_companies;
DROP POLICY IF EXISTS "Allow all" ON public.search_configs;

CREATE POLICY "Allow all" ON public.jobs FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all" ON public.applications FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all" ON public.resumes FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all" ON public.email_threads FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all" ON public.target_companies FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all" ON public.search_configs FOR ALL USING (true) WITH CHECK (true);
