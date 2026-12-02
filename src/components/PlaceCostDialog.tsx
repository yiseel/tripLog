import { useEffect, useId, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { v4 as uuid } from 'uuid'
import type { CostItem, Place } from '../types/trip'
import { useDialog } from '../hooks/useDialog'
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
  const dialog = useDialog()
  /** 이미 저장된 비용이 있을 때만 [비용 삭제] */
  const hasSaved = place.cost !== undefined || (place.costItems?.length ?? 0) > 0
  const [rows, setRows] = useState<Row[]>(() =>
    (place.costItems ?? []).map((item) => ({
      id: item.id,
      name: item.name,
      amount: item.amount !== undefined ? String(item.amount) : '',
    })),
  )
  const [total, setTotal] = useState(() =>
    !place.costItems?.some((item) => item.amount !== undefined) && place.cost !== undefined ? String(place.cost) : '',
  )
  const [focusId, setFocusId] = useState<string | null>(null)
  const [error, setError] = useState('')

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
    // 금액은 적었는데 내역명이 빈 줄이 있으면 저장하지 않는다
    if (rows.some((row) => row.amount !== '' && !row.name.trim())) {
      setError('상세 내역의 내역명을 입력해 주세요.')
      return
    }
    // 총 비용(내역 합계 또는 직접 입력)이 비어 있으면 저장하지 않는다
    if (!itemized && !total) {
      setError('총 비용을 입력해 주세요.')
      return
    }
    // 이름도 금액도 없는 줄은 저장하지 않는다
    const items: CostItem[] = rows
      .filter((row) => row.name.trim() || row.amount !== '')
      .map((row) => ({
        id: row.id,
        name: row.name.trim(),
        ...(row.amount !== '' ? { amount: Number(row.amount) } : {}),
      }))
    onSave({
      cost: itemized ? itemSum : Number(total),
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
              onChange={(e) => {
                setTotal(digits(e.target.value))
                setError('')
              }}
              readOnly={itemized}
              autoFocus={rows.length === 0}
            />
            <span aria-hidden="true">원</span>
          </div>
        </label>

        {/* 상세 내역은 총 비용과 구분되는 박스. 안내 문구는 내역이 있어도 계속 보인다 */}
        <section className="cost-dialog__items" aria-label="상세 내역">
          <div className="cost-dialog__items-head">
            <span>상세 내역</span>
            <button type="button" className="booking__add" onClick={addRow} aria-label="상세 내역 추가" />
          </div>
          <p className="cost-dialog__guide">상세 내역을 추가하면 금액이 자동 합산됩니다.</p>
          {rows.length > 0 && (
            <ul className="cost-dialog__list">
              {rows.map((row) => (
                <li key={row.id} className="cost-dialog__row">
                  <input
                    value={row.name}
                    onChange={(e) => {
                      updateRow(row.id, { name: e.target.value })
                      setError('')
                    }}
                    aria-label="내역명"
                    autoFocus={row.id === focusId}
                  />
                  <div className="cost-input">
                    <input
                      inputMode="numeric"
                      value={withCommas(row.amount)}
                      onChange={(e) => {
                        const amount = digits(e.target.value)
                        updateRow(row.id, { amount })
                        // 내역 금액을 쓰는 순간 직접 입력했던 총 비용은 버린다 — 내역을 다 지우면 총 비용은 빈칸
                        if (amount) setTotal('')
                      }}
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
        </section>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <div className="dialog__actions">
          {/* 저장은 값이 있을 때만 되므로, 비용을 비우려면 여기서 지운다 */}
          {hasSaved && (
            <button
              type="button"
              className="btn btn--danger cost-dialog__delete"
              onClick={async () => {
                const confirmed = await dialog.confirm({
                  title: '비용 삭제',
                  message: '이 장소의 비용과 상세 내역을 삭제할까요?',
                  confirmText: '삭제',
                  danger: true,
                })
                if (!confirmed) return
                onSave({ cost: undefined, costItems: undefined })
                onClose()
              }}
            >
              비용 삭제
            </button>
          )}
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
