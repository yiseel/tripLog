-- 장소 비용 상세 내역 ([{ id, name, amount }]). 비용 화면에서 내역을 쓴 장소만 값이 있다.
-- places.cost 는 그대로 총 금액(내역에 금액이 있으면 그 합계)을 담는다.

alter table public.places
  add column if not exists cost_items jsonb;

comment on column public.places.cost_items is '비용 상세 내역 [{ id, name, amount }]. cost 는 이 금액들의 합계';

notify pgrst, 'reload schema';
