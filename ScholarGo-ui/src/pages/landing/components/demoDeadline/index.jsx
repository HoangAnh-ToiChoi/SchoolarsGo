import { useReducedMotion } from 'framer-motion';
import * as m from 'framer-motion/m';
import { BellIcon } from '@heroicons/react/24/solid';

import LiftItem from '~/pages/landing/components/liftItem';
import { DEMO_MONTH, DEMO_PIPELINE, DEMO_REMINDER, LIFT_TIMING } from '~/pages/landing/constants';
import { buildMonthCells } from '~/pages/landing/helpers';
import { useScreenActive } from '~/pages/landing/hooks';
import { TONE_CLASS } from '~/utils/palette';

const CELLS = buildMonthCells(DEMO_MONTH);

function MonthCalendar() {
  return (
    <div className="rounded-panel border border-line bg-white p-3 shadow-tile sm:p-4">
      <div className="mb-2 flex items-center justify-between sm:mb-3">
        <span className="text-ui font-bold text-heading sm:text-block-title">{DEMO_MONTH.title}</span>
        <span className="text-label text-fg-muted">3 hạn sắp tới</span>
      </div>
      <div className="grid grid-cols-7 gap-0.5 text-center text-label-sm sm:gap-1 sm:text-label">
        {DEMO_MONTH.weekdays.map((day) => <span key={day} className="font-semibold text-fg-muted">{day}</span>)}
        {CELLS.map((day, index) => {
          const tone = day ? DEMO_MONTH.marks[day] : null;
          const highlight = day === DEMO_MONTH.highlight;
          return (
            <span key={index} className={`flex h-6 flex-col items-center justify-center gap-0.5 rounded-inner sm:h-8 md:h-9 ${highlight ? 'bg-brand-50 font-extrabold text-brand-600' : 'text-heading'}`}>
              {day}
              {tone && <span aria-hidden="true" className={`size-1 rounded-pill sm:size-1.5 ${TONE_CLASS[tone].dot}`} />}
            </span>
          );
        })}
      </div>
    </div>
  );
}

// Thông báo nhắc hạn: chuông rung nhẹ một lần sau khi màn trồi lên xong
function ReminderToast() {
  const reduceMotion = useReducedMotion();
  const isActive = useScreenActive();
  return (
    <div className="flex items-center gap-2.5 rounded-tile border border-line bg-white px-3 py-2 shadow-menu sm:gap-3 sm:px-4 sm:py-3">
      <m.span
        aria-hidden="true"
        className="flex size-8 shrink-0 items-center justify-center rounded-pill bg-brand-600 text-white sm:size-9"
        animate={isActive && !reduceMotion ? { rotate: [0, -14, 12, -8, 0] } : { rotate: 0 }}
        transition={{ duration: 0.7, delay: LIFT_TIMING.enterDelay + LIFT_TIMING.enter + 0.2 }}
      >
        <BellIcon className="size-4" />
      </m.span>
      <span className="min-w-0">
        <span className="block truncate text-ui font-bold text-heading">{DEMO_REMINDER.title}</span>
        <span className="block truncate text-label text-fg-muted">{DEMO_REMINDER.detail}</span>
      </span>
    </div>
  );
}

// Demo màn 4: lịch tháng luôn hiển thị trên cả mobile lẫn desktop (thu gọn ô ngày trên màn nhỏ);
// thông báo nhắc nổi góc trên ở màn rộng (xl+), xếp gọn phía trên lịch ở tablet/mobile.
export default function DemoDeadline() {
  return (
    <div className="relative flex min-w-0 flex-col gap-2.5 sm:gap-3 lg:gap-4">
      {/* Mảng bay nào cũng có transform nên tự thành một lớp riêng: phải đặt z để thẻ nhắc nằm trên lịch */}
      <LiftItem order={4} className="z-10 xl:absolute xl:-right-2 xl:-top-8">
        <div className="xl:rotate-2">
          <ReminderToast />
        </div>
      </LiftItem>
      <LiftItem order={3} className="xl:mr-10">
        <MonthCalendar />
      </LiftItem>
      <ol className="grid grid-cols-3 gap-2" aria-label="Các bước của đơn (minh họa)">
        {DEMO_PIPELINE.map((item, index) => (
          <LiftItem key={item.stage} as="li" order={5 + index} className="flex min-w-0 flex-col gap-1.5">
            <span className="truncate text-label font-semibold text-fg-muted">{item.stage}</span>
            <span className="flex items-center gap-2 rounded-tile border border-line bg-white px-3 py-2 shadow-tile">
              <span aria-hidden="true" className={`size-2 shrink-0 rounded-pill ${TONE_CLASS[item.tone].dot}`} />
              <span className="truncate text-label font-bold text-heading md:text-ui">{item.title}</span>
            </span>
          </LiftItem>
        ))}
      </ol>
    </div>
  );
}
