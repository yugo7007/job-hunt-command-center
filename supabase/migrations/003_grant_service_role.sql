-- ============================================
-- Grant full table & sequence privileges to service_role
-- (required for backend scanner & GitHub Actions)
-- ============================================

GRANT USAGE ON SCHEMA public TO service_role;

GRANT ALL ON TABLE
  public.jobs,
  public.applications,
  public.resumes,
  public.email_threads,
  public.target_companies,
  public.search_configs
TO service_role;

GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
