-- জীবনখাতা: Supabase টেবিল ও নিরাপত্তা নিয়ম
-- Supabase ড্যাশবোর্ড > SQL Editor-এ পুরোটা পেস্ট করে Run চাপুন।

create table if not exists public.jk_data (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  id         text        not null,
  data       jsonb       not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- প্রত্যেকে শুধু নিজের সারি দেখতে ও বদলাতে পারবে
alter table public.jk_data enable row level security;

drop policy if exists "own rows: select" on public.jk_data;
drop policy if exists "own rows: insert" on public.jk_data;
drop policy if exists "own rows: update" on public.jk_data;
drop policy if exists "own rows: delete" on public.jk_data;

create policy "own rows: select" on public.jk_data for select to authenticated using ((select auth.uid()) = user_id);
create policy "own rows: insert" on public.jk_data for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own rows: update" on public.jk_data for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own rows: delete" on public.jk_data for delete to authenticated using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.jk_data to authenticated;
