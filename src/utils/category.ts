import type { CategoryGroup } from '../types/trip'

/**
 * 장소 종류 — 세부값("점심", "소품샵" …)은 Place.category, 대분류(식사·관광·숙소·기타)는 Place.categoryGroup.
 * 대분류는 타임라인 색 구분용이고, 직접입력 값도 고른 대분류를 유지하려고 함께 저장한다.
 * 대분류를 저장하기 전의 예전 데이터는 세부값으로 거꾸로 찾는다(목록에 없으면 '기타').
 */
export type { CategoryGroup }

const GROUP_KEYS: CategoryGroup[] = ['meal', 'tour', 'stay', 'etc']

export function isCategoryGroup(value: unknown): value is CategoryGroup {
  return GROUP_KEYS.includes(value as CategoryGroup)
}

export const CATEGORY_GROUPS: { key: CategoryGroup; label: string; options: string[] }[] = [
  { key: 'meal', label: '식사', options: ['아침', '점심', '저녁', '간식', '카페', '술집'] },
  { key: 'tour', label: '관광', options: ['관광지', '체험', '쇼핑', '소품샵'] },
  { key: 'stay', label: '숙소', options: ['호텔', '펜션'] },
  // 목록에 없는 직접 입력값도 기타로 본다
  { key: 'etc', label: '기타', options: ['이동'] },
]

/** 대분류. 세부값이 비어 있으면 undefined, 저장된 대분류가 있으면 그것, 없으면 세부값으로 찾고 목록에 없으면 'etc' */
export function categoryGroup(category?: string, saved?: CategoryGroup): CategoryGroup | undefined {
  const value = category?.trim()
  if (!value) return undefined
  if (saved && isCategoryGroup(saved)) return saved
  return CATEGORY_GROUPS.find((group) => group.options.includes(value))?.key ?? 'etc'
}
