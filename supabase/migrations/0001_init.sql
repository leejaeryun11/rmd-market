-- R.M.D Market 기본 표와 영상 보관함 (PLAN 작업 2)

-- 동작 데이터: 상태는 검사 통과 → 승인 → 정형화 완료 → 판매 중 / 반려
create table if not exists public.motions (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  supported_robots text[] not null default '{}',
  price integer check (price is null or price >= 0),
  status text not null check (status in ('checked', 'approved', 'formatted', 'on_sale', 'rejected')),
  provider_name text not null,
  video_path text,
  joints jsonb,
  reject_reason text,
  created_at timestamptz not null default now()
);

-- 판매 기록 (이번 실습에서는 샘플 판매 기록만 넣는다)
create table if not exists public.purchases (
  id uuid primary key default gen_random_uuid(),
  motion_id uuid not null references public.motions (id) on delete cascade,
  buyer_name text not null,
  amount integer not null check (amount >= 0),
  created_at timestamptz not null default now()
);

-- 브라우저용 공개 키로는 아무것도 읽거나 쓰지 못하게 막는다.
-- 앱은 서버 쪽 코드에서만 비밀 키로 접근한다 (PRD 7번, PLAN 세부 단계).
alter table public.motions enable row level security;
alter table public.purchases enable row level security;

-- 원본 영상 보관함: 비공개, 100MB 이하 mp4·mov만 (PRD 5번 업로드 조건)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('videos', 'videos', false, 104857600, array['video/mp4', 'video/quicktime'])
on conflict (id) do nothing;
