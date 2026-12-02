import { useEffect, useId, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { v4 as uuid } from 'uuid'
import type { CostItem, Place } from '../types/trip'
import { Icon } from './Icon'

interface Props {
  /** "DAY 1" 등 */
  dayLabel: string
  place: Place
  onClose: () => void
  onSave: (cost: Pick<Place, 'cost' | 'costItems'>) => void
}

/** 입력 중 금액 — 숫자만 담은 문자열 */
interface Row {
  id: string
  name: string
  amount: string
}

const digits = (value: string) => value.replace(/[^\d]/g, '')
const withCommas = (value: string) => (value ? Number(value).toLocaleString('ko-KR') : '')

/**
 * 비용 화면의 장소 비용 팝업.
 * 상세 내역에 금액이 하나라도 있으면 총 비용 = 내역 합계, 없으면 직접 입력한 총 비용.
 */
export function PlaceCostDialog({ dayLabel, place, onClose, onSave }: Props) {
  const titleId = useId()
  const [rows, setRows] = useState<Row[]>(() =>
    (place.costItems ?? []).map((item) => ({
      id: item.id,
      name: item.name,
      amount: item.amount !== undefined ? String(item.amount) : '',
    })),
  )
  const [total, setTotal] = useState(() =>
    !place.costItems?.some((item) => item.amount !== undefined) && place.cost !== undefined
      ? String(place.cost)
      : '',
  )
  const [focusId, setFocusId] = useState<string | null>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const priced = rows.filter((row) => row.amount !== '')
  const itemized = priced.length > 0
  const itemSum = priced.reduce((sum, row) => sum + Number(row.amount), 0)

  const addRow = () => {
    const id = uuid()
    setRows((current) => [...current, { id, name: '', amount: '' }])
    setFocusId(id)
  }

  const updateRow = (id: string, patch: Partial<Row>) =>
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)))

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    // 이름도 금액도 없는 줄은 저장하지 않는다
    const items: CostItem[] = rows
      .filter((row) => row.name.trim() || row.amount !== '')
      .map((row) => ({
        id: row.id,
        name: row.name.trim(),
        ...(row.amount !== '' ? { amount: Number(row.amount) } : {}),
      }))
    onSave({
      cost: itemized ? itemSum : total ? Number(total) : undefined,
      costItems: items.length > 0 ? items : undefined,
    })
    onClose()
  }

  // rise 애니메이션의 transform 안에서 fixed 위치가 어긋나지 않도록 body로 포털
  return createPortal(
    <div className="dialog-backdrop" role="presentation" onClick={onClose}>
      <form
        className="dialog cost-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
      >
        <div className="cost-dialog__head">
          <p className="modal__eyebrow">{dayLabel}</p>
          <h2 id={titleId} className="dialog__title cost-dialog__title" title={place.name}>
            {place.name}
          </h2>
        </div>

        <label className="cost-dialog__field">
          <span>총 비용</span>
          <div className="cost-input">
            <input
              inputMode="numeric"
              value={itemized ? withCommas(String(itemSum)) : withCommas(total)}
              onChange={(e) => setTotal(digits(e.target.value))}
              readOnly={itemized}
              autoFocus={rows.length === 0}
            />
            <span aria-hidden="true">원</span>
          </div>
          {itemized && <small className="cost-dialog__hint">상세 내역 합계로 자동 계산됩니다</small>}
        </label>

        <div className="cost-dialog__items">
          <div className="cost-dialog__items-head">
            <span>상세 내역</span>
            <button type="button" className="booking__add" onClick={addRow} aria-label="상세 내역 추가" />
          </div>
          {rows.length === 0 ? (
            <p className="booking__empty">상세 내역을 추가하면 금액이 자동 합산됩니다.</p>
          ) : (
            <ul className="cost-dialog__list">
              {rows.map((row) => (
                <li key={row.id} className="cost-dialog__row">
                  <input
                    value={row.name}
                    onChange={(e) => updateRow(row.id, { name: e.target.value })}
                    aria-label="내역명"
                    autoFocus={row.id === focusId}
                  />
                  <div className="cost-input">
                    <input
                      inputMode="numeric"
                      value={withCommas(row.amount)}
                      onChange={(e) => updateRow(row.id, { amount: digits(e.target.value) })}
                      aria-label="금액"
                    />
                    <span aria-hidden="true">원</span>
                  </div>
                  <button
                    type="button"
                    className="notes-row__remove"
                    onClick={() => setRows((current) => current.filter((item) => item.id !== row.id))}
                    aria-label="내역 삭제"
                  >
                    <Icon name="x" size={15} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="dialog__actions">
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            취소
          </button>
          <button type="submit" className="btn btn--primary">
            저장
          </button>
        </div>
      </form>
    </div>,
    document.body,
  )
}

