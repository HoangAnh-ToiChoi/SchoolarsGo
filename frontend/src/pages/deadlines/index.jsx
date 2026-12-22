import { useMemo, useState } from 'react';
import { format, isSameDay } from 'date-fns';
import { CalendarDaysIcon } from '@heroicons/react/24/solid';

import EmptyState from '~/components/common/emptyState';
import PageHeader from '~/components/common/pageHeader';
import Reveal from '~/components/common/reveal';
import SlowLoading from '~/components/common/slowLoading';
import StateNotice from '~/components/common/stateNotice';
import { Skeleton } from '~/components/ui/skeleton';
import { useSlowLoading } from '~/hooks/useSlowLoading';
import ColorLegend from '~/pages/deadlines/components/colorLegend';
import EventList from '~/pages/deadlines/components/eventList';
import MonthCalendar from '~/pages/deadlines/components/monthCalendar';
import { useDeadlineEvents } from '~/pages/deadlines/hooks';

const UPCOMING_LIMIT = 8;

// Trang Lịch hạn nộp UI 2.0 (Khuôn C): lịch tháng + chú giải 4 mức + danh sách "Trong 30 ngày tới",
// xếp dọc trên mobile, đủ 5 trạng thái (loading, offline, error, empty, data).
export default function DeadlinesPage() {
  const { events, isLoading, isError, isOffline, refetch } = useDeadlineEvents();
  const isSlow = useSlowLoading(isLoading);
  const [month, setMonth] = useState(() => new Date());
  const [selected, setSelected] = useState(() => new Date());

  const upcoming = useMemo(() => events.filter((e) => !e.isPast).slice(0, UPCOMING_LIMIT), [events]);
  const selectedEvents = useMemo(() => events.filter((e) => isSameDay(e.date, selected)), [events, selected]);

  const changeMonth = (next) => {
    setMonth(next);
    if (isSameDay(next, new Date())) setSelected(next);
  };

  return (
    <section className="flex min-w-0 flex-col gap-5" aria-labelledby="deadlines-title">
      <PageHeader
        title={<span id="deadlines-title">Lịch hạn nộp</span>}
        description="Hạn nộp của các học bổng bạn đã lưu và đơn ứng tuyển đang theo dõi."
      />
      {isSlow && <SlowLoading />}

      {isOffline && (
        <StateNotice tone="offline" description="Lịch hạn nộp sẽ tải lại khi có mạng." onRetry={refetch} />
      )}

      {isError && (
        <StateNotice tone="error" title="Không tải được lịch hạn nộp" onRetry={refetch} />
      )}

      {isLoading && (
        <div role="status" className="flex flex-wrap items-start gap-6">
          <span className="sr-only">Đang tải lịch hạn nộp…</span>
          <Skeleton aria-hidden="true" className="h-calendar min-w-0 flex-[999_1_560px] rounded-tile" />
          <Skeleton aria-hidden="true" className="h-calendar flex-[1_1_300px] rounded-tile" />
        </div>
      )}

      {!isLoading && !isError && !isOffline && events.length === 0 && (
        <EmptyState
          icon={CalendarDaysIcon}
          title="Chưa có hạn nộp nào để theo dõi"
          description="Bấm nút lưu trên thẻ học bổng hoặc tạo đơn ứng tuyển, hạn nộp sẽ tự hiện tại đây."
          descriptionClassName="max-w-md"
        />
      )}

      {!isLoading && !isError && !isOffline && events.length > 0 && (
        <div className="flex flex-wrap items-start gap-6">
          <Reveal className="min-w-0 flex-[999_1_560px]">
            <div className="flex flex-col gap-5 rounded-tile border border-line bg-surface p-5 shadow-tile">
              <MonthCalendar month={month} onMonthChange={changeMonth} selected={selected} onSelect={setSelected} events={events} />
              <div className="border-t border-line-soft pt-4">
                <ColorLegend />
              </div>
            </div>
          </Reveal>

          <div className="flex max-w-full flex-[1_1_300px] flex-col gap-4">
            <Reveal index={1}>
              <div className="rounded-tile border border-line bg-surface p-5 shadow-tile">
                <h2 className="text-block-title text-heading">Ngày {format(selected, 'dd/MM/yyyy')}</h2>
                <EventList events={selectedEvents} emptyText="Không có mốc nào trong ngày này." />
              </div>
            </Reveal>
            <Reveal index={2}>
              <div className="rounded-tile border border-line bg-surface p-5 shadow-tile">
                <h2 className="text-block-title text-heading">Trong 30 ngày tới</h2>
                <EventList events={upcoming} emptyText="Không còn hạn nộp nào sắp tới." />
              </div>
            </Reveal>
          </div>
        </div>
      )}
    </section>
  );
}
