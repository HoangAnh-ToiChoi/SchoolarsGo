import LiftItem from '~/pages/landing/components/liftItem';
import ScreenText from '~/pages/landing/components/screenText';
import { COMPARE_COLUMNS, COMPARE_CRITERIA } from '~/pages/landing/constants';

// Cột lệch nhẹ lên xuống cho cảm giác vừa được thả vào bảng (chỉ bật ở màn rộng để tablet thẳng hàng gọn gàng)
const COLUMN_OFFSET = ['lg:translate-y-0', 'lg:-translate-y-4', 'lg:translate-y-3'];

function CompareColumn({ column, offset }) {
  return (
    <div className={`min-w-0 flex-1 overflow-hidden rounded-tile border border-line bg-white shadow-tile ${offset}`}>
      <div className="flex h-14 flex-col justify-center border-b border-line px-3">
        <span className="truncate text-ui font-bold text-heading">{column.title}</span>
        <span className="text-label-sm text-fg-muted">Đã lưu</span>
      </div>
      {column.values.map((value, row) => {
        const best = column.best.includes(row);
        return (
          <div key={COMPARE_CRITERIA[row]} className={`${row > 2 ? 'hidden sm:flex' : 'flex'} h-11 items-center border-t border-line-soft px-3 text-label md:h-12 md:text-ui ${best ? 'bg-brand-50 font-bold text-brand-600' : 'text-heading'}`}>
            <span className="sr-only">{COMPARE_CRITERIA[row]}: </span>
            <span className="truncate">{value}</span>
            {best && <span className="sr-only"> (có lợi nhất)</span>}
          </div>
        );
      })}
    </div>
  );
}

// Màn 3: ba học bổng đã lưu xếp cạnh nhau, ô có lợi nhất mỗi dòng tô hồng; khay so sánh nổi bên dưới
export default function ScreenCompare() {
  return (
    <div className="mx-auto grid h-full max-w-2xl grid-cols-1 content-center items-center gap-5 px-5 pr-11 pb-4 pt-header md:px-10 md:pr-14 lg:max-w-content lg:grid-cols-2 lg:gap-10 lg:px-8 lg:pr-14 lg:pb-16 xl:gap-12 xl:px-8">
      <div className="order-2 flex min-w-0 flex-col gap-5 lg:order-1">
        <div className="flex gap-2 md:gap-3">
          {/* Cột nhãn cũng phải là một mảng bay: để đứng yên thì nó nằm lại đè lên màn sau tới khi màn này gỡ hẳn */}
          <LiftItem order={3} aria-hidden="true" className="hidden w-24 shrink-0 flex-col pt-14 xl:flex">
            {COMPARE_CRITERIA.map((criterion) => (
              <span key={criterion} className="flex h-12 items-center text-label font-semibold text-fg-muted">{criterion}</span>
            ))}
          </LiftItem>
          {COMPARE_COLUMNS.map((column, index) => (
            <LiftItem key={column.title} order={3 + index} className="flex min-w-0 flex-1">
              <CompareColumn column={column} offset={COLUMN_OFFSET[index]} />
            </LiftItem>
          ))}
        </div>
        <LiftItem order={6} className="hidden self-center rounded-pill bg-heading px-4 py-2.5 text-label font-semibold text-white md:block">
          3 học bổng trong khay so sánh
        </LiftItem>
      </div>

      <div className="order-1 lg:order-2">
        <ScreenText id="so-sanh" />
      </div>
    </div>
  );
}
