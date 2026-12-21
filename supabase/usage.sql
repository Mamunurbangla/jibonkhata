-- জীবনখাতা: মোবাইলের অ্যাপ-ব্যবহারের হিসাব (Android অ্যাপ "জীবনখাতা সময়" এখানে লেখে)
-- Supabase ড্যাশবোর্ড > SQL Editor > New query-তে পুরোটা পেস্ট করে Run চাপুন।

create table if not exists public.jk_usage (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  device     text        not null,
  day        date        not null,
  pkg        text        not null,
  app        text        not null,
  secs       integer     not null default 0,
  opens      integer     not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, device, day, pkg)
);

create index if not exists jk_usage_user_day on public.jk_usage (user_id, day);

alter table public.jk_usage enable row level security;

drop policy if exists "own usage: select" on public.jk_usage;
drop policy if exists "own usage: insert" on public.jk_usage;
drop policy if exists "own usage: update" on public.jk_usage;
drop policy if exists "own usage: delete" on public.jk_usage;

create policy "own usage: select" on public.jk_usage for select to authenticated using ((select auth.uid()) = user_id);
create policy "own usage: insert" on public.jk_usage for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own usage: update" on public.jk_usage for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own usage: delete" on public.jk_usage for delete to authenticated using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.jk_usage to authenticated;
