-- 현장 분류와 로봇 학습 데이터 변환 결과 (AI ② 로봇 학습 데이터 변환기)
-- site: 가정(home)·공장(factory)·병원(hospital)·공통 동작(common). 변환 전에는 비어 있다
-- dataset: 정형화된 관절 벡터를 로봇 학습용으로 바꾼 결과(움직임 데이터·학습 에피소드·품질 검사)
alter table public.motions add column if not exists site text
  check (site is null or site in ('home', 'factory', 'hospital', 'common'));
alter table public.motions add column if not exists dataset jsonb;
