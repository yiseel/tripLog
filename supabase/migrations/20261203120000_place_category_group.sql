-- 장소 종류 대분류 (meal / tour / stay / etc). 직접입력한 세부값도 고른 대분류(타임라인 색)를 유지하려고 저장한다.
-- 값이 없는 예전 장소는 앱이 세부값(category)으로 대분류를 계산한다.

alter table public.places
  add column if not exists category_group text;

comment on column public.places.category_group is '장소 종류 대분류: meal(식사) / tour(관광) / stay(숙소) / etc(기타)';

notify pgrst, 'reload schema';
