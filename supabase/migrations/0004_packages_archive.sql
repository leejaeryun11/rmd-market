-- 판매 패키지(여러 동작을 묶은 상품)와 원본 영상 영구 보관 표시

-- 원본 영상 영구 보관: 운영자가 켜면 30일 자동 삭제에서 빠진다 (PRD 7번 30일 규칙의 예외, 운영자가 직접 고른 영상만)
alter table public.motions add column if not exists keep_original boolean not null default false;

-- 묶음 패키지: 운영자가 판매 중인 동작 여러 개를 골라 한 상품으로 판다
create table if not exists public.packages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  site text check (site is null or site in ('home', 'factory', 'hospital', 'common')),
  price integer not null check (price >= 0),
  motion_ids uuid[] not null default '{}',
  status text not null default 'on_sale' check (status in ('on_sale', 'hidden')),
  is_sample boolean not null default false,
  created_at timestamptz not null default now()
);

-- 브라우저용 공개 키로는 읽거나 쓰지 못하게 막는다 (서버 비밀 키로만 접근)
alter table public.packages enable row level security;
