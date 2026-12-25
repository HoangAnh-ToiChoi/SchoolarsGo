import { LIFT_SCREENS } from '~/pages/landing/constants';

// Dưới cùng, thẳng lề trái với tiêu đề (cùng khung max-w-content với menu và chân trang): đang ở màn mấy trên 6 và gợi ý
// màn sau. Bấm gợi ý để sang màn sau.
export default function LiftCounter({ index, onNext }) {
  const hint = LIFT_SCREENS[index].nextHint;
  const total = LIFT_SCREENS.length;
  // Màn đầu và màn cuối có chân trang ở đáy: đẩy bộ đếm lên trên chân trang
  const hasFooter = index === 0 || index === total - 1;

  return (
    <div className={`pointer-events-none fixed inset-x-0 z-20 mx-auto hidden max-w-content items-center gap-3 px-8 text-label font-semibold text-fg-muted transition-[bottom] duration-300 lg:flex ${hasFooter ? 'bottom-20' : 'bottom-6'}`}>
      <span className="text-heading">{String(index + 1).padStart(2, '0')}</span>
      <span aria-hidden="true" className="relative h-0.5 w-12 overflow-hidden rounded-pill bg-line">
        <span className="absolute inset-y-0 left-0 bg-brand-600 transition-all duration-500 motion-reduce:transition-none" style={{ width: `${((index + 1) / total) * 100}%` }} />
      </span>
      <span>{String(total).padStart(2, '0')}</span>
      {hint && (
        <button type="button" onClick={onNext} className="pointer-events-auto ml-2 rounded-pill px-2 py-1 outline-none hover:text-heading focus-visible:ring-2 focus-visible:ring-ring/50">
          {hint} ↓
        </button>
      )}
    </div>
  );
}
