-- AIapply private account workspace and résumé storage.
create table if not exists public.user_workspace (
  user_id uuid primary key references auth.users(id) on delete cascade,
  profile jsonb not null default '{}'::jsonb,
  applications jsonb not null default '[]'::jsonb,
  saved_jobs jsonb not null default '[]'::jsonb,
  resume_path text,
  resume_file_name text,
  active_resume_id uuid,
  profile_reviewed_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.user_workspace add column if not exists resume_path text;
alter table public.user_workspace add column if not exists resume_file_name text;
alter table public.user_workspace add column if not exists active_resume_id uuid;
create index if not exists user_workspace_active_resume_id_idx on public.user_workspace(active_resume_id);
alter table public.user_workspace add column if not exists profile_reviewed_at timestamptz;
alter table public.user_workspace enable row level security;
drop policy if exists "Users can read their own workspace" on public.user_workspace;
create policy "Users can read their own workspace" on public.user_workspace for select to authenticated using ((select auth.uid())=user_id);
drop policy if exists "Users can insert their own workspace" on public.user_workspace;
create policy "Users can insert their own workspace" on public.user_workspace for insert to authenticated with check ((select auth.uid())=user_id);
drop policy if exists "Users can update their own workspace" on public.user_workspace;
create policy "Users can update their own workspace" on public.user_workspace for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
grant select,insert,update on public.user_workspace to authenticated;

create table if not exists public.resume_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  storage_path text not null,
  file_name text not null,
  mime_type text not null,
  extracted_text text not null default '',
  extracted_profile jsonb not null default '{}'::jsonb,
  missing_fields text[] not null default '{}',
  review_status text not null default 'needs_review' check (review_status in ('needs_review','confirmed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, storage_path)
);
create index if not exists resume_documents_user_created_idx on public.resume_documents(user_id, created_at desc);
alter table public.resume_documents enable row level security;
drop policy if exists "Users can read their own resumes" on public.resume_documents;
create policy "Users can read their own resumes" on public.resume_documents for select to authenticated using ((select auth.uid())=user_id);
drop policy if exists "Users can insert their own resumes" on public.resume_documents;
create policy "Users can insert their own resumes" on public.resume_documents for insert to authenticated with check ((select auth.uid())=user_id);
drop policy if exists "Users can update their own resumes" on public.resume_documents;
create policy "Users can update their own resumes" on public.resume_documents for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
drop policy if exists "Users can delete their own resumes" on public.resume_documents;
create policy "Users can delete their own resumes" on public.resume_documents for delete to authenticated using ((select auth.uid())=user_id);
grant select,insert,update,delete on public.resume_documents to authenticated;

alter table public.user_workspace drop constraint if exists user_workspace_active_resume_id_fkey;
alter table public.user_workspace add constraint user_workspace_active_resume_id_fkey foreign key (active_resume_id) references public.resume_documents(id) on delete set null;

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('resumes','resumes',false,10485760,array['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
on conflict (id) do update set public=false,file_size_limit=10485760,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "Users can upload their own resumes" on storage.objects;
create policy "Users can upload their own resumes" on storage.objects for insert to authenticated with check (bucket_id='resumes' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists "Users can read their own resume files" on storage.objects;
create policy "Users can read their own resume files" on storage.objects for select to authenticated using (bucket_id='resumes' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists "Users can update their own resume files" on storage.objects;
create policy "Users can update their own resume files" on storage.objects for update to authenticated using (bucket_id='resumes' and (storage.foldername(name))[1]=(select auth.uid())::text) with check (bucket_id='resumes' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists "Users can delete their own resume files" on storage.objects;
create policy "Users can delete their own resume files" on storage.objects for delete to authenticated using (bucket_id='resumes' and (storage.foldername(name))[1]=(select auth.uid())::text);
