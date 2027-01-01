create or replace function public.prevent_award_votes_after_midnight()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  vote_edition integer;
  ballot_opens timestamptz;
  ballot_closes timestamptz;
begin
  if new.edition !~ '^[0-9]{4}$' then
    raise exception 'Invalid award edition';
  end if;

  vote_edition := new.edition::integer;
  ballot_opens := make_date(vote_edition, 12, 25)::timestamp at time zone 'Africa/Nairobi';
  ballot_closes := (make_date(vote_edition + 1, 1, 1)::timestamp at time zone 'Africa/Nairobi')
    - interval '30 minutes';

  if now() < ballot_opens or now() >= ballot_closes then
    raise exception 'This award ballot is closed';
  end if;

  return new;
end;
$$;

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

  select award_votes.nominee_player_id
    into winner
    from public.award_votes
    where award_votes.edition = p_edition
    group by award_votes.nominee_player_id
    order by random()
    limit 1;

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

do $$
declare
  nairobi_now timestamp;
  active_edition integer;
  winner uuid;
begin
  nairobi_now := timezone('Africa/Nairobi', now());

  if extract(month from nairobi_now) = 12 and extract(day from nairobi_now) >= 25 then
    active_edition := extract(year from nairobi_now)::integer;
  elsif extract(month from nairobi_now) = 1 and extract(day from nairobi_now) <= 30 then
    active_edition := extract(year from nairobi_now)::integer - 1;
  end if;

  if active_edition is not null
    and now() >= (make_date(active_edition + 1, 1, 1)::timestamp at time zone 'Africa/Nairobi')
  then
    select award_votes.nominee_player_id
      into winner
      from public.award_votes
      where award_votes.edition = active_edition::text
      group by award_votes.nominee_player_id
      order by random()
      limit 1;

    if winner is not null then
      insert into public.award_winners (edition, player_id, revealed_at)
        values (active_edition::text, winner, now())
        on conflict (edition) do update
          set player_id = excluded.player_id,
              revealed_at = excluded.revealed_at;
    end if;
  end if;
end;
$$;
