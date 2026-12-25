import { motion, useReducedMotion } from 'framer-motion';
import { BellIcon } from '@heroicons/react/24/solid';

import LiftItem from '~/pages/landing/components/liftItem';
import { DEMO_MONTH, DEMO_PIPELINE, DEMO_REMINDER, LIFT_TIMING } from '~/pages/landing/constants';
import { buildMonthCells } from '~/pages/landing/helpers';
import { TONE_CLASS } from '~/utils/palette';

const CELLS = buildMonthCells(DEMO_MONTH);

function MonthCalendar() {
  return (
    <div className="rounded-panel border border-line bg-white p-4 shadow-tile">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-block-title text-heading">{DEMO_MONTH.title}</span>
        <span className="text-label text-fg-muted">3 hạn sắp tới</span>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-label">
        {DEMO_MONTH.weekdays.map((day) => <span key={day} className="font-semibold text-fg-muted">{day}</span>)}
        {CELLS.map((day, index) => {
          const tone = day ? DEMO_MONTH.marks[day] : null;
          const highlight = day === DEMO_MONTH.highlight;
          return (
            <span key={index} className={`flex h-8 flex-col items-center justify-center gap-0.5 rounded-inner md:h-9 ${highlight ? 'bg-brand-50 font-extrabold text-brand-600' : 'text-heading'}`}>
              {day}
              {tone && <span aria-hidden="true" className={`size-1.5 rounded-pill ${TONE_CLASS[tone].dot}`} />}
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
  return (
    <div className="flex items-center gap-3 rounded-tile border border-line bg-white px-4 py-3 shadow-menu">
      <motion.span
        aria-hidden="true"
        className="flex size-9 shrink-0 items-center justify-center rounded-pill bg-brand-600 text-white"
        animate={reduceMotion ? undefined : { rotate: [0, -14, 12, -8, 0] }}
        transition={{ duration: 0.7, delay: LIFT_TIMING.enterDelay + LIFT_TIMING.enter + 0.2 }}
      >
        <BellIcon className="size-4" />
      </motion.span>
      <span>
        <span className="block text-ui font-bold text-heading">{DEMO_REMINDER.title}</span>
        <span className="block text-label text-fg-muted">{DEMO_REMINDER.detail}</span>
      </span>
    </div>
  );
}

// Demo màn 4: lịch tháng có chấm hạn, thông báo nhắc nổi góc trên ở màn rộng (xl+), xếp gọn phía trên lịch ở tablet/mobile
export default function DemoDeadline() {
  return (
    <div className="relative flex min-w-0 flex-col gap-3 lg:gap-4">
      <LiftItem order={4} className="xl:absolute xl:-right-2 xl:-top-8">
        <div className="xl:rotate-2">
          <ReminderToast />
        </div>
      </LiftItem>
      <LiftItem order={3} className="hidden sm:block xl:mr-10">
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
