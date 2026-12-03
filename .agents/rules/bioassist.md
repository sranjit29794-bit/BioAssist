- Supabase is used ONLY as a PostgreSQL host via DATABASE_URL. Do not add
  supabase-js, supabase-py, Supabase Auth or Storage SDK calls unless I ask.
  Schema changes go through Alembic migrations only, never through the
  dashboard or a Supabase skill/MCP. Keep RLS enabled with no anon policies.