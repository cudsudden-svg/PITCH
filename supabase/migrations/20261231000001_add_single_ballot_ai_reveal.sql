create table if not exists public.award_votes (
  edition text not null,
  voter_player_id uuid not null references public.players(id) on delete cascade,
  nominee_player_id uuid not null references public.players(id) on delete cascade,
  cast_at timestamptz not null default now(),
  primary key (edition, voter_player_id)
);

alter table public.award_votes enable row level security;
grant select, insert, update on public.award_votes to anon, authenticated;

drop policy if exists "award_votes_public_read" on public.award_votes;
create policy "award_votes_public_read"
  on public.award_votes for select to anon, authenticated
  using (true);

drop policy if exists "award_votes_public_insert" on public.award_votes;
create policy "award_votes_public_insert"
  on public.award_votes for insert to anon, authenticated
  with check (
    exists (
      select 1 from public.players
      where players.id = voter_player_id and players.is_active
    )
    and exists (
      select 1 from public.players
      where players.id = nominee_player_id and players.is_active
    )
  );

drop policy if exists "award_votes_public_update" on public.award_votes;
create policy "award_votes_public_update"
  on public.award_votes for update to anon, authenticated
  using (
    exists (
      select 1 from public.players
      where players.id = voter_player_id and players.is_active
    )
  )
  with check (
    exists (
      select 1 from public.players
      where players.id = voter_player_id and players.is_active
    )
    and exists (
      select 1 from public.players
      where players.id = nominee_player_id and players.is_active
    )
  );

create or replace function public.prevent_award_votes_after_midnight()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  vote_edition integer;
begin
  if new.edition !~ '^[0-9]{4}$' then
    raise exception 'Invalid award edition';
  end if;

  vote_edition := new.edition::integer;
  if now() >= (make_date(vote_edition + 1, 1, 1)::timestamp at time zone 'Africa/Nairobi') then
    raise exception 'This award ballot is closed';
  end if;

  return new;
end;
$$;

drop trigger if exists award_votes_close_at_midnight on public.award_votes;
create trigger award_votes_close_at_midnight
  before insert or update on public.award_votes
  for each row execute function public.prevent_award_votes_after_midnight();

create or replace function public.reveal_ballon_dor_winner(p_edition text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  target_edition integer;
  winner uuid;
begin
  if p_edition !~ '^[0-9]{4}$' then
    raise exception 'Invalid award edition';
  end if;

  target_edition := p_edition::integer;
  if now() < (make_date(target_edition + 1, 1, 1)::timestamp at time zone 'Africa/Nairobi') then
    raise exception 'The award ceremony has not started yet';
  end if;

  select award_winners.player_id
    into winner
    from public.award_winners
    where award_winners.edition = p_edition;

  if winner is not null then
    return winner;
  end if;

  with ballot_totals as (
    select nominee_player_id as player_id, count(*)::numeric as ballot_count
      from public.award_votes
      where edition = p_edition
      group by nominee_player_id
  ),
  match_totals as (
    select
      player_match_stats.player_id,
      count(*) filter (where coalesce(player_match_stats.minutes_played, 0) > 0)::numeric as appearances,
      coalesce(avg(player_match_stats.rating) filter (where coalesce(player_match_stats.minutes_played, 0) > 0), 0)::numeric as average_rating,
      coalesce(sum(player_match_stats.goals), 0)::numeric as goals,
      coalesce(sum(player_match_stats.assists), 0)::numeric as assists,
      coalesce(sum(player_match_stats.saves), 0)::numeric as saves
    from public.player_match_stats
    join public.matches on matches.id = player_match_stats.match_id
    where matches.match_date >= make_date(target_edition, 1, 1)
      and matches.match_date < make_date(target_edition + 1, 1, 1)
    group by player_match_stats.player_id
  )
  select ballot_totals.player_id
    into winner
    from ballot_totals
    left join match_totals using (player_id)
    order by
      (
        ballot_totals.ballot_count * 2 +
        coalesce(match_totals.average_rating, 0) * 4 +
        coalesce(match_totals.goals, 0) * 2 +
        coalesce(match_totals.assists, 0) * 1.5 +
        coalesce(match_totals.appearances, 0) * 0.25 +
        coalesce(match_totals.saves, 0) * 0.1
      ) desc,
      ballot_totals.ballot_count desc,
      coalesce(match_totals.goals, 0) desc,
      coalesce(match_totals.assists, 0) desc,
      coalesce(match_totals.average_rating, 0) desc,
      ballot_totals.player_id;

  if winner is null then
    raise exception 'No nominations were submitted for this edition';
  end if;

  insert into public.award_winners (edition, player_id, revealed_at)
    values (p_edition, winner, now())
    on conflict (edition) do nothing;

  select award_winners.player_id
    into winner
    from public.award_winners
    where award_winners.edition = p_edition;

  return winner;
end;
$$;

revoke all on function public.reveal_ballon_dor_winner(text) from public;
grant execute on function public.reveal_ballon_dor_winner(text) to anon, authenticated;

revoke insert, update, delete on public.award_winners from anon, authenticated;
