-- DocVault: one-time Supabase setup
-- Paste all of this into Supabase > SQL Editor > New query > Run.
-- Safe to run more than once.

-- 1. The list of your documents (name, folder, dates, tags)
create table if not exists public.documents (
  id           uuid primary key default gen_random_uuid(),
  owner        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title        text not null,
  folder       text not null default 'Other',
  tags         text[] not null default '{}',
  file_path    text not null,          -- where the file sits in storage
  file_name    text not null,          -- original file name
  file_size    bigint,
  mime_type    text,
  doc_date     date default current_date,
  expiry_date  date,                   -- for passport, CSCS card, etc.
  notes        text,
  encrypted    boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists documents_owner_idx  on public.documents (owner);
create index if not exists documents_folder_idx on public.documents (owner, folder);
create index if not exists documents_expiry_idx on public.documents (owner, expiry_date);

-- Keep "updated_at" correct automatically
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists documents_touch on public.documents;
create trigger documents_touch before update on public.documents
for each row execute function public.touch_updated_at();

-- 2. Lock the list: each person only ever sees their own rows
alter table public.documents enable row level security;

drop policy if exists "docs: read own"   on public.documents;
drop policy if exists "docs: add own"    on public.documents;
drop policy if exists "docs: change own" on public.documents;
drop policy if exists "docs: delete own" on public.documents;

create policy "docs: read own"   on public.documents for select using (auth.uid() = owner);
create policy "docs: add own"    on public.documents for insert with check (auth.uid() = owner);
create policy "docs: change own" on public.documents for update using (auth.uid() = owner) with check (auth.uid() = owner);
create policy "docs: delete own" on public.documents for delete using (auth.uid() = owner);

-- 3. Private file storage (not public, 50 MB max per file)
insert into storage.buckets (id, name, public, file_size_limit)
values ('documents', 'documents', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = 52428800;

-- 4. Lock the files: each person can only touch files in their own folder
--    (files are saved as  <your user id>/<file>)
drop policy if exists "files: read own"   on storage.objects;
drop policy if exists "files: add own"    on storage.objects;
drop policy if exists "files: change own" on storage.objects;
drop policy if exists "files: delete own" on storage.objects;

create policy "files: read own" on storage.objects for select
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "files: add own" on storage.objects for insert
  with check (bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "files: change own" on storage.objects for update
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "files: delete own" on storage.objects for delete
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text);
