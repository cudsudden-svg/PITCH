create table if not exists public.award_winners (
  edition text primary key,
  player_id uuid not null references public.players(id) on delete restrict,
  revealed_at timestamptz not null default now()
);

alter table public.award_winners enable row level security;

grant select on public.award_winners to anon, authenticated;
grant insert, update, delete on public.award_winners to authenticated;

drop policy if exists "award_winners_public_read" on public.award_winners;
create policy "award_winners_public_read"
  on public.award_winners for select to anon, authenticated
  using (true);

drop policy if exists "award_winners_editor_write" on public.award_winners;
create policy "award_winners_editor_write"
  on public.award_winners for all to authenticated
  using (
    exists (
      select 1 from public.profiles
      where profiles.id = auth.uid()
        and profiles.role in ('owner', 'editor')
    )
  )
  with check (
    exists (
      select 1 from public.profiles
      where profiles.id = auth.uid()
        and profiles.role in ('owner', 'editor')
    )
  );
