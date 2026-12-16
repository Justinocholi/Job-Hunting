create table public.jobpilot_workspaces (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) <= 10485760),
  updated_at timestamptz not null default now()
);

alter table public.jobpilot_workspaces enable row level security;
revoke all on public.jobpilot_workspaces from anon;
grant select, insert, update, delete on public.jobpilot_workspaces to authenticated;

create policy "Owners can read workspace" on public.jobpilot_workspaces
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Owners can insert workspace" on public.jobpilot_workspaces
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Owners can update workspace" on public.jobpilot_workspaces
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Owners can delete workspace" on public.jobpilot_workspaces
  for delete to authenticated using ((select auth.uid()) = user_id);
