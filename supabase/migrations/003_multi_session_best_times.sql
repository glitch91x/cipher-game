-- CIPHER//60 — Multiple sessions per player + best-time leaderboard
-- Additive. Existing puzzles, profiles, attempts, and completed sessions are
-- preserved. No table is dropped or recreated.

begin;

-- ---------------------------------------------------------------------------
-- 1. Session state machine
-- ---------------------------------------------------------------------------
alter table public.game_attempts
  drop constraint if exists game_attempts_status_check;

alter table public.game_attempts
  add constraint game_attempts_status_check
  check (status in (
    'assigned', 'in_progress', 'submitted',
    'completed', 'expired', 'abandoned'
  ));

-- ---------------------------------------------------------------------------
-- 2. One active session per player (replaces one session per player)
-- ---------------------------------------------------------------------------
-- Safety for any pre-existing duplicate active rows: keep the most recent one.
with active_ranked as (
  select
    id,
    row_number() over (
      partition by user_id
      order by started_at desc nulls last, id
    ) as rn
  from public.game_attempts
  where status in ('assigned', 'in_progress', 'submitted')
)
update public.game_attempts g
   set status = 'abandoned'
  from active_ranked r
 where g.id = r.id
   and r.rn > 1;

alter table public.game_attempts
  drop constraint if exists game_attempts_one_session_per_user;
drop index if exists public.game_attempts_one_session_per_user;

create unique index if not exists game_attempts_one_active_per_user
  on public.game_attempts (user_id)
  where status in ('assigned', 'in_progress', 'submitted');

-- ---------------------------------------------------------------------------
-- 3. Best-time indexes
-- ---------------------------------------------------------------------------
create index if not exists idx_game_attempts_best_time
  on public.game_attempts (user_id, duration_ms, completed_at)
  where status = 'completed' and is_correct = true;

-- ---------------------------------------------------------------------------
-- 4. Atomic puzzle assignment / resume
-- ---------------------------------------------------------------------------
create or replace function public.start_game_session(
  p_user_id uuid,
  p_duration_minutes integer default 30
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  v_session public.game_attempts%rowtype;
  v_puzzle_id text;
  v_minutes integer;
begin
  if p_user_id is null then
    return jsonb_build_object(
      'session', null,
      'resumed', false,
      'exhausted', false
    );
  end if;

  v_minutes := greatest(5, least(180, coalesce(p_duration_minutes, 30)));

  -- Serialize concurrent starts for this player.
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));

  -- Give legacy active rows a server expiry without changing their start time.
  update public.game_attempts
     set started_at = coalesce(started_at, now()),
         expires_at = coalesce(started_at, now()) + make_interval(mins => v_minutes)
   where user_id = p_user_id
     and status in ('assigned', 'in_progress', 'submitted')
     and expires_at is null;

  -- Close an active session whose clock has run out.
  update public.game_attempts
     set status = 'expired'
   where user_id = p_user_id
     and status in ('assigned', 'in_progress', 'submitted')
     and expires_at <= now();

  -- Resume the single remaining active session.
  select * into v_session
    from public.game_attempts
   where user_id = p_user_id
     and status in ('assigned', 'in_progress', 'submitted')
   order by started_at desc nulls last
   limit 1;

  if v_session.id is not null then
    return jsonb_build_object(
      'session', to_jsonb(v_session),
      'resumed', true,
      'exhausted', false
    );
  end if;

  -- Assign a puzzle this player has never received.
  select p.id into v_puzzle_id
    from public.puzzles_public p
   where not exists (
     select 1
       from public.game_attempts g
      where g.user_id = p_user_id
        and g.puzzle_id = p.id
   )
   order by random()
   limit 1;

  if v_puzzle_id is null then
    return jsonb_build_object(
      'session', null,
      'resumed', false,
      'exhausted', true
    );
  end if;

  insert into public.game_attempts (
    user_id,
    puzzle_id,
    status,
    started_at,
    expires_at,
    is_correct
  )
  values (
    p_user_id,
    v_puzzle_id,
    'in_progress',
    now(),
    now() + make_interval(mins => v_minutes),
    false
  )
  returning * into v_session;

  return jsonb_build_object(
    'session', to_jsonb(v_session),
    'resumed', false,
    'exhausted', false
  );
end;
$function$;

-- ---------------------------------------------------------------------------
-- 5. Atomic completion with server-calculated duration
-- ---------------------------------------------------------------------------
create or replace function public.complete_game_session(
  p_session_id uuid,
  p_user_id uuid,
  p_submitted_answer text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  v_session public.game_attempts%rowtype;
  v_correct_answer text;
  v_now timestamptz := clock_timestamp();
begin
  select * into v_session
    from public.game_attempts
   where id = p_session_id
     and user_id = p_user_id
   for update;

  if v_session.id is null then
    return jsonb_build_object('outcome', 'not_found');
  end if;

  if v_session.status = 'completed' then
    return jsonb_build_object(
      'outcome', 'completed',
      'session', to_jsonb(v_session)
    );
  end if;

  if v_session.status not in ('assigned', 'in_progress', 'submitted') then
    return jsonb_build_object(
      'outcome', 'inactive',
      'session', to_jsonb(v_session)
    );
  end if;

  if v_session.expires_at is not null and v_session.expires_at <= v_now then
    update public.game_attempts
       set status = 'expired'
     where id = v_session.id
     returning * into v_session;

    return jsonb_build_object(
      'outcome', 'expired',
      'session', to_jsonb(v_session)
    );
  end if;

  -- Defense in depth: only the stored answer can complete the session.
  select correct_answer into v_correct_answer
    from public.puzzles_private
   where puzzle_id = v_session.puzzle_id;

  if v_correct_answer is null
     or p_submitted_answer is distinct from v_correct_answer then
    return jsonb_build_object(
      'outcome', 'incorrect',
      'session', to_jsonb(v_session)
    );
  end if;

  update public.game_attempts
     set status = 'completed',
         is_correct = true,
         submitted_answer = p_submitted_answer,
         submitted_at = v_now,
         completed_at = v_now,
         duration_ms = greatest(
           0,
           floor(
             extract(epoch from (v_now - coalesce(started_at, v_now))) * 1000
           )::integer
         )
   where id = v_session.id
   returning * into v_session;

  -- Completion and the correct-answer audit row are one transaction.
  insert into public.answer_attempts (
    session_id,
    user_id,
    submitted_answer,
    is_correct
  )
  values (
    v_session.id,
    p_user_id,
    p_submitted_answer,
    true
  );

  return jsonb_build_object(
    'outcome', 'correct',
    'session', to_jsonb(v_session)
  );
end;
$function$;

-- ---------------------------------------------------------------------------
-- 6. Player progress (unique puzzles assigned, completed, exhausted)
-- ---------------------------------------------------------------------------
create or replace function public.get_player_progress(p_user_id uuid)
returns table (
  played integer,
  completed integer,
  total integer,
  exhausted boolean
)
language sql
stable
security definer
set search_path = public, pg_temp
as $function$
  with counts as (
    select
      (select count(distinct puzzle_id)
         from public.game_attempts
        where user_id = p_user_id)::integer as played,
      (select count(*)
         from public.game_attempts
        where user_id = p_user_id
          and status = 'completed'
          and is_correct = true)::integer as completed,
      (select count(*)
         from public.puzzles_public)::integer as total
  )
  select
    played,
    completed,
    total,
    played >= total as exhausted
  from counts;
$function$;

-- ---------------------------------------------------------------------------
-- 7. Best completion per player (no College_ID, no private puzzle data)
-- ---------------------------------------------------------------------------
create or replace function public.get_player_best_times()
returns table (
  user_id uuid,
  username text,
  duration_ms integer,
  completed_at timestamptz
)
language sql
stable
security definer
set search_path = public, pg_temp
as $function$
  select
    b.user_id,
    p.username,
    b.duration_ms,
    b.completed_at
  from (
    select distinct on (g.user_id)
      g.user_id,
      g.duration_ms,
      g.completed_at
    from public.game_attempts g
    where g.status = 'completed'
      and g.is_correct = true
      and g.duration_ms is not null
      and g.completed_at is not null
    order by g.user_id, g.duration_ms asc, g.completed_at asc
  ) b
  join public.profiles p on p.id = b.user_id
  order by b.duration_ms asc, b.completed_at asc;
$function$;

-- ---------------------------------------------------------------------------
-- 8. RLS + execution privileges
-- ---------------------------------------------------------------------------
alter table public.game_attempts enable row level security;
alter table public.profiles enable row level security;
alter table public.answer_attempts enable row level security;

revoke all on function public.start_game_session(uuid, integer)
  from public, anon, authenticated;
revoke all on function public.complete_game_session(uuid, uuid, text)
  from public, anon, authenticated;
revoke all on function public.get_player_progress(uuid)
  from public, anon, authenticated;
revoke all on function public.get_player_best_times()
  from public, anon, authenticated;

grant execute on function public.start_game_session(uuid, integer)
  to service_role;
grant execute on function public.complete_game_session(uuid, uuid, text)
  to service_role;
grant execute on function public.get_player_progress(uuid)
  to service_role;
grant execute on function public.get_player_best_times()
  to service_role;

comment on function public.start_game_session(uuid, integer) is
  'Assigns the next unplayed puzzle or resumes the single active session for one player.';
comment on function public.complete_game_session(uuid, uuid, text) is
  'Atomically completes an active session after server-side answer verification.';
comment on function public.get_player_progress(uuid) is
  'Unique puzzles assigned, completed count, total pool size, and exhausted state.';
comment on function public.get_player_best_times() is
  'Fastest verified completion per player. Used by the best-time leaderboard.';

commit;
