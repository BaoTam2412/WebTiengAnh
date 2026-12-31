-- ============================================================
-- Sổ Từ Vựng — Supabase PostgreSQL Schema & Row Level Security
-- Chạy toàn bộ file này 1 lần trong Supabase Dashboard -> SQL Editor
-- ============================================================

-- 1. Bảng bộ thẻ (decks)
create table if not exists public.decks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  description text not null default '',
  category text not null default 'Khác',
  created_at timestamptz not null default now(),
  last_opened_at timestamptz not null default now()
);

-- 2. Bảng từ vựng (cards)
create table if not exists public.cards (
  id uuid primary key default gen_random_uuid(),
  deck_id uuid not null references public.decks (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  term text not null,
  phonetic text not null default '',
  definition text not null,
  example text not null default '',
  status text not null default 'new' check (status in ('new', 'learning', 'mastered')),
  srs_level integer not null default 0,
  next_review_at timestamptz,
  last_reviewed_at timestamptz,
  lapse_count integer not null default 0,
  position integer not null default 0,
  created_at timestamptz not null default now()
);

-- 3. Indexes tối ưu truy vấn theo user và deck
create index if not exists idx_decks_user_last_opened
  on public.decks (user_id, last_opened_at desc);

create index if not exists idx_cards_deck_position
  on public.cards (deck_id, position asc, created_at asc);

create index if not exists idx_cards_user_id
  on public.cards (user_id);

create index if not exists idx_cards_user_next_review
  on public.cards (user_id, next_review_at);

-- 4. Cấp quyền truy cập bảng cho role authenticated + Bật Row Level Security (RLS)
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.decks to authenticated;
grant select, insert, update, delete on public.cards to authenticated;

alter table public.decks enable row level security;
alter table public.cards enable row level security;

-- 5. Chính sách phân quyền cho bảng decks (chỉ chủ sở hữu được đọc/sửa/xóa)
drop policy if exists "decks_select_own" on public.decks;
create policy "decks_select_own"
  on public.decks for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "decks_insert_own" on public.decks;
create policy "decks_insert_own"
  on public.decks for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "decks_update_own" on public.decks;
create policy "decks_update_own"
  on public.decks for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "decks_delete_own" on public.decks;
create policy "decks_delete_own"
  on public.decks for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- 6. Chính sách phân quyền cho bảng cards (chỉ chủ sở hữu được đọc/sửa/xóa)
drop policy if exists "cards_select_own" on public.cards;
create policy "cards_select_own"
  on public.cards for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "cards_insert_own" on public.cards;
create policy "cards_insert_own"
  on public.cards for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "cards_update_own" on public.cards;
create policy "cards_update_own"
  on public.cards for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "cards_delete_own" on public.cards;
create policy "cards_delete_own"
  on public.cards for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- 7. Bảng lưu tiến trình học dở (Learn / Flashcard) đồng bộ đa trình duyệt & điện thoại
create table if not exists public.study_progress (
  user_id uuid not null references auth.users (id) on delete cascade,
  deck_id uuid not null references public.decks (id) on delete cascade,
  mode text not null check (mode in ('learn', 'flashcard')),
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, deck_id, mode)
);

grant select, insert, update, delete on public.study_progress to authenticated;

alter table public.study_progress enable row level security;

drop policy if exists "study_progress_select_own" on public.study_progress;
create policy "study_progress_select_own"
  on public.study_progress for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "study_progress_insert_own" on public.study_progress;
create policy "study_progress_insert_own"
  on public.study_progress for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "study_progress_update_own" on public.study_progress;
create policy "study_progress_update_own"
  on public.study_progress for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "study_progress_delete_own" on public.study_progress;
create policy "study_progress_delete_own"
  on public.study_progress for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- 8. Bảng lưu danh sách thư mục (giữ cả thư mục rỗng và đồng bộ giữa laptop & điện thoại)
create table if not exists public.folders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

grant select, insert, update, delete on public.folders to authenticated;

alter table public.folders enable row level security;

drop policy if exists "folders_select_own" on public.folders;
create policy "folders_select_own"
  on public.folders for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "folders_insert_own" on public.folders;
create policy "folders_insert_own"
  on public.folders for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "folders_update_own" on public.folders;
create policy "folders_update_own"
  on public.folders for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "folders_delete_own" on public.folders;
create policy "folders_delete_own"
  on public.folders for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- 9. Bổ sung cột Lặp lại ngắt quãng (SRS) cho bảng cards đã tồn tại (an toàn khi chạy lại nhiều lần)
alter table public.cards
  add column if not exists srs_level integer not null default 0,
  add column if not exists next_review_at timestamptz,
  add column if not exists last_reviewed_at timestamptz,
  add column if not exists lapse_count integer not null default 0;
