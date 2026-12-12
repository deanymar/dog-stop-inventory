# supabase/migrations

Plain SQL files, one change each, numbered in the order they were run: `001_description.sql`, `002_...`.
Dean reviews and runs each one in the Supabase SQL editor, then commits it here, so git becomes the record of what the database
looks like (this replaces adding new sections to PROMPTS.md).

Best first step: a full snapshot of the live database, so Claude Code stops guessing at tables, views and policies:
- Supabase CLI: `supabase login`, `supabase link --project-ref mksihwrogjvvldttlovv`, then
  `supabase db dump --schema public -f supabase/schema.sql` (needs Docker), or
- Dashboard: Database > Backups is data; for structure use the SQL editor to list tables/views/policies and save the output here.
