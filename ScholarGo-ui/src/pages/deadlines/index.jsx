import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { format, isSameDay } from 'date-fns';
import { CalendarDaysIcon, SignalSlashIcon } from '@heroicons/react/24/solid';

import PageHeader from '~/components/common/pageHeader';
import Reveal from '~/components/common/reveal';
import SlowLoading from '~/components/common/slowLoading';
import { Button } from '~/components/ui/button';
import { Skeleton } from '~/components/ui/skeleton';
import { useSlowLoading } from '~/hooks/useSlowLoading';
import { ROUTES } from '~/utils/routes';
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
        <div role="status" className="flex flex-col items-center rounded-tile border border-dashed border-line bg-surface p-10 text-center shadow-tile">
          <SignalSlashIcon className="size-7 text-fg-muted" aria-hidden="true" />
          <p className="mt-3 text-block-title text-heading">Đang chờ kết nối mạng</p>
          <p className="mt-1 text-ui text-fg-muted">Lịch hạn nộp sẽ tải lại khi có mạng.</p>
          <Button type="button" variant="outline" onClick={refetch} className="mt-4">
            Thử lại
          </Button>
        </div>
      )}

      {isError && (
        <div role="alert" className="rounded-tile border border-line bg-surface p-10 text-center shadow-tile">
          <p className="text-block-title text-heading">Không tải được lịch hạn nộp</p>
          <Button type="button" variant="outline" onClick={refetch} className="mt-4">
            Thử lại
          </Button>
        </div>
      )}

      {isLoading && (
        <div role="status" className="flex flex-wrap items-start gap-6">
          <span className="sr-only">Đang tải lịch hạn nộp…</span>
          <Skeleton aria-hidden="true" className="h-calendar min-w-0 flex-[999_1_560px] rounded-tile" />
          <Skeleton aria-hidden="true" className="h-calendar flex-[1_1_300px] rounded-tile" />
        </div>
      )}

      {!isLoading && !isError && !isOffline && events.length === 0 && (
        <Reveal>
          <div className="flex flex-col items-center rounded-tile border border-dashed border-line bg-surface px-6 py-12 text-center shadow-tile">
            <span className="flex size-12 items-center justify-center rounded-pill bg-brand-50 text-brand-600">
              <CalendarDaysIcon className="size-6" aria-hidden="true" />
            </span>
            <p className="mt-4 text-block-title text-heading">Chưa có hạn nộp nào để theo dõi</p>
            <p className="mt-1 max-w-md text-ui text-fg-muted">
              Bấm nút lưu trên thẻ học bổng hoặc tạo đơn ứng tuyển, hạn nộp sẽ tự hiện tại đây.
            </p>
            <Button asChild className="mt-5">
              <Link to={ROUTES.home}>Tìm học bổng</Link>
            </Button>
          </div>
        </Reveal>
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
