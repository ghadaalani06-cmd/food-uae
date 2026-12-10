-- FoodAI cross-device user data storage
-- Run this script once in Supabase Dashboard → SQL Editor.

create table if not exists public.foodai_user_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.foodai_user_data enable row level security;

drop policy if exists "FoodAI users can read their own data" on public.foodai_user_data;
create policy "FoodAI users can read their own data"
  on public.foodai_user_data
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "FoodAI users can insert their own data" on public.foodai_user_data;
create policy "FoodAI users can insert their own data"
  on public.foodai_user_data
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "FoodAI users can update their own data" on public.foodai_user_data;
create policy "FoodAI users can update their own data"
  on public.foodai_user_data
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant select, insert, update on public.foodai_user_data to authenticated;
