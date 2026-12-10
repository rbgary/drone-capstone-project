-- This file was created on 12/09/2026 with the assistance of Claude Code in VS Code
-- (Claude Opus 5.5, Anthropic, 2026). New accounts default to the read-only viewer role.
--
-- ── profiles.role defaults to 'viewer' ──────────────────────────────────
--
-- Sign-up is open on the hosted project, and 0001_init gave every new account
-- 'operator', the role every write policy checks (public.is_operator()). A
-- stranger who signed up with the public key could therefore write data.
-- From here a new account can only read; an operator is made by hand, as
-- docs/features/supabase/accounts-and-roles.txt ("CREATING AN OPERATOR")
-- already describes. Existing accounts keep their role.
--
-- Applied to the hosted project by hand on 2026-12-09, before this file was
-- committed; re-running it is harmless.

alter table public.profiles alter column role set default 'viewer';
