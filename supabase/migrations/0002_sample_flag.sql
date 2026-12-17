-- 샘플 데이터 표시: 다시 넣을 때 샘플만 지우고 새로 넣을 수 있게 한다
alter table public.motions add column if not exists is_sample boolean not null default false;
alter table public.purchases add column if not exists is_sample boolean not null default false;
