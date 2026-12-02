import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { LinksDialog } from '../components/LinksDialog'
import { ScheduleTable } from '../components/ScheduleTable'
import { TimelineView } from '../components/TimelineView'
import { tripPageFallback } from '../components/TripPageFallback'
import type { AuthApi } from '../hooks/useAuth'
import type { TripsApi } from '../hooks/useTrips'
import type { TicketSegment, Tickets, Transport } from '../types/trip'
import { hasLodging, hasReservation, reservationLinks, tripTotalCost } from '../utils/costs'
import {
  autoTitle,
  dayCount,
  formatCost,
  formatDateDot,
  formatShortDateWithWeekday,
} from '../utils/dates'
import { normalizeTickets } from '../utils/tickets'
import { Icon, type IconName } from '../components/Icon'

interface Props {
  api: TripsApi
  auth: AuthApi
}

const TRANSPORT: Record<Transport, { label: string; icon: IconName }> = {
  car: { label: '자동차', icon: 'car' },
  bus: { label: '버스', icon: 'bus' },
  train: { label: '기차', icon: 'train' },
  plane: { label: '비행기', icon: 'plane' },
}

const LEGS: { key: keyof Tickets; label: string }[] = [
  { key: 'outbound', label: '가는 편' },
  { key: 'inbound', label: '오는 편' },
]

function hasContent(segment: TicketSegment): boolean {
  return Object.values(segment).some((value) => value.trim() !== '')
}

/** 탑승권 모양 한 구간: [출발지 시간] → [도착지 시간], 아래에 편명 (금액은 비용 화면에서) */
function BoardingPass({ segment, icon }: { segment: TicketSegment; icon: IconName }) {
  return (
    <li className="pass">
      <div className="pass__route">
        <div>
          <small>FROM</small>
          <strong>{segment.from || '-'}</strong>
          <span>{segment.departTime || '--:--'}</span>
        </div>
        <span className="pass__icon" aria-hidden="true">
          <Icon name={icon} size={18} />
        </span>
        <div className="pass__end">
          <small>TO</small>
          <strong>{segment.to || '-'}</strong>
          <span>{segment.arriveTime || '--:--'}</span>
        </div>
      </div>
      <div className="pass__stub">
        <span>{segment.name || '티켓'}</span>
      </div>
    </li>
  )
}

/** 목록에서 여행을 누르면 보이는 정보 화면. 수정은 [수정] → /trips/:id/edit */
export function TripViewPage({ api, auth }: Props) {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const trip = api.getTrip(id)
  const [view, setView] = useState<'timeline' | 'schedule'>('timeline')
  // 기타 예약 링크 팝업 — 열린 예약의 이름과 링크
  const [linksOf, setLinksOf] = useState<{ title: string; links: string[] } | null>(null)

  const fallback = tripPageFallback(api, auth, trip)
  if (fallback || !trip) return fallback

  const tickets = normalizeTickets(trip.tickets)
  const transport = trip.transport ? TRANSPORT[trip.transport] : null
  const showTickets =
    trip.transport &&
    trip.transport !== 'car' &&
    (tickets.outbound.some(hasContent) || tickets.inbound.some(hasContent))

  const nights = dayCount(trip.startDate, trip.endDate) - 1
  const nightsLabel = nights < 0 ? '일정 미정' : nights === 0 ? '당일치기' : `${nights}박 ${nights + 1}일`
  const places = trip.days.flat()
  // 여행 전 예약(교통·숙소·기타)까지 포함
  const totalCost = tripTotalCost(trip)
  const lodgings = (trip.lodgings ?? []).filter(hasLodging)
  const reservations = (trip.reservations ?? []).filter(hasReservation)
  const bookings = [
    {
      key: 'lodgings',
      icon: 'bed' as IconName,
      label: '숙소',
      empty: '등록된 숙소가 없습니다',
      items: lodgings.map((item) => ({
        id: item.id,
        name: item.name || '숙소',
        detail: item.address,
        links: [] as string[],
      })),
    },
    {
      key: 'reservations',
      icon: 'calendarCheck' as IconName,
      label: '기타 예약',
      empty: '등록된 예약이 없습니다',
      items: reservations.map((item) => ({
        id: item.id,
        name: item.name || '예약',
        detail: item.memo,
        links: reservationLinks(item),
      })),
    },
  ]

  const facts: { icon: IconName; label: string; value: string }[] = [
    { icon: 'mapPin', label: '지역', value: trip.region || '-' },
    { icon: 'users', label: '같이 간 사람', value: trip.companions.trim() || '혼자' },
    { icon: transport?.icon ?? 'compass', label: '교통수단', value: transport?.label ?? '-' },
    { icon: 'target', label: '목적', value: trip.purpose?.trim() || '-' },
  ]

  return (
    <div className="page page--detail">
      <header className="detail-top">
        <div className="detail-top__inner">
          <Link to="/" className="back-link">
            <Icon name="arrowLeft" size={16} />
            Trip Log
          </Link>
          <div className="detail-top__actions">
            <Link to={`/trips/${trip.id}/notes`} className="btn btn--ghost">
              준비물 · 메모
            </Link>
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => navigate(`/trips/${trip.id}/edit`)}
            >
              수정
            </button>
          </div>
        </div>
      </header>

      <div className="detail-body trip-view">
        {/* 목록 카드와 같은 티켓 모양 */}
        <section className="trip-view__ticket-wrap">
          <div className="trip-view__ticket">
            <div className="trip-view__ticket-main">
              <div className="trip-card__head">
                <span className="trip-card__label">TRIP TICKET</span>
                <span className="trip-card__type">{trip.tripType === 'overseas' ? '해외' : '국내'}</span>
              </div>
              <h1 className="trip-view__title">{trip.title || autoTitle(trip.region)}</h1>

              <div className="trip-view__route">
                <div>
                  <small>출발</small>
                  <strong>{formatDateDot(trip.startDate) || '----.--.--'}</strong>
                  {trip.startDate && <span>{formatShortDateWithWeekday(trip.startDate)}</span>}
                </div>
                <div className="trip-view__route-mid">
                  <Icon name={transport?.icon ?? 'arrowRight'} size={24} />
                  <small>{nightsLabel}</small>
                </div>
                <div className="trip-view__route-end">
                  <small>도착</small>
                  <strong>{formatDateDot(trip.endDate) || '----.--.--'}</strong>
                  {trip.endDate && <span>{formatShortDateWithWeekday(trip.endDate)}</span>}
                </div>
              </div>
            </div>

            <div className="trip-view__ticket-stub">
              <span>
                장소 <strong>{places.length}</strong>곳
              </span>
              <span>
                총 비용 <strong>{totalCost > 0 ? formatCost(totalCost) : '-'}</strong>
              </span>
              <Link to={`/trips/${trip.id}/costs`} className="text-btn">
                비용 상세
                <Icon name="arrowRight" size={13} />
              </Link>
              <span className="trip-card__barcode" aria-hidden="true" />
            </div>
          </div>
        </section>

        <dl className="trip-view__facts">
          {facts.map((fact) => (
            <div key={fact.label} className="trip-view__fact">
              <span className="trip-view__fact-icon" aria-hidden="true">
                <Icon name={fact.icon} size={19} />
              </span>
              <dt>{fact.label}</dt>
              <dd title={fact.value}>{fact.value}</dd>
            </div>
          ))}
        </dl>

        {/* 숙소 / 기타 예약 — 이름·주소(메모). 금액은 비용 화면에서 */}
        <section className="trip-view__bookings">
          {bookings.map((group) => (
            <div key={group.key} className={`booking-card booking-card--${group.key}`}>
              <h3>
                <span className="booking-card__icon" aria-hidden="true">
                  <Icon name={group.icon} size={16} />
                </span>
                {group.label}
                {group.items.length > 0 && <small>{group.items.length}</small>}
              </h3>
              {group.items.length === 0 ? (
                <p className="trip-view__empty">{group.empty}</p>
              ) : (
                <ul>
                  {group.items.map((item) => (
                    <li key={item.id} className={item.links.length > 0 ? 'has-links' : undefined}>
                      <strong title={item.name}>{item.name}</strong>
                      {item.detail && <span title={item.detail}>{item.detail}</span>}
                      {/* 링크가 있으면 오른쪽 끝에 버튼 → 링크 목록 팝업 */}
                      {item.links.length > 0 && (
                        <button
                          type="button"
                          className="booking-card__links"
                          onClick={() => setLinksOf({ title: item.name, links: item.links })}
                          aria-label={`${item.name} 링크 ${item.links.length}개 보기`}
                        >
                          <Icon name="link" size={13} />
                          링크{item.links.length > 1 && <small>{item.links.length}</small>}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </section>

        {showTickets && transport && (
          <section className="trip-view__passes">
            {LEGS.map(({ key, label }) => {
              const segments = tickets[key].filter(hasContent)
              return (
                <div key={key} className="trip-view__leg">
                  <h3>
                    {label}
                    {segments.length > 1 && <small>경유 {segments.length - 1}회</small>}
                  </h3>
                  {segments.length === 0 ? (
                    <p className="trip-view__empty">입력된 티켓이 없습니다</p>
                  ) : (
                    <ol>
                      {segments.map((segment, index) => (
                        <BoardingPass key={index} segment={segment} icon={transport.icon} />
                      ))}
                    </ol>
                  )}
                </div>
              )
            })}
          </section>
        )}

        <section className="timeline-section">
          <div className="timeline-section__head">
            <div className="timeline-section__title">
              <h2>일자별 타임라인</h2>
              <div className="segmented trip-view__toggle" role="radiogroup" aria-label="보기 방식">
                {(['timeline', 'schedule'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    role="radio"
                    aria-checked={view === mode}
                    className={`segmented__item${view === mode ? ' segmented__item--active' : ''}`}
                    onClick={() => setView(mode)}
                  >
                    {mode === 'timeline' ? '타임라인' : '스케줄'}
                  </button>
                ))}
              </div>
            </div>
            <p>
              {view === 'schedule'
                ? '시간대 순으로 정렬되며, 시간대가 없는 장소는 등록 순서대로 아래에 표시됩니다'
                : '장소를 추가·수정하려면 위의 수정 버튼을 눌러 주세요'}
            </p>
          </div>
          {view === 'schedule' ? (
            <ScheduleTable startDate={trip.startDate} days={trip.days} showCost={false} />
          ) : (
            <TimelineView startDate={trip.startDate} days={trip.days} />
          )}
        </section>
      </div>

      {linksOf && (
        <LinksDialog title={linksOf.title} links={linksOf.links} onClose={() => setLinksOf(null)} />
      )}
    </div>
  )
}
