import { LIFT_SCREENS } from '~/pages/landing/constants';

// Cột chấm bên phải: chấm đang chọn kéo dài, bấm chấm nào bay tới màn đó
export default function LiftDots({ index, onSelect }) {
  return (
    <nav aria-label="Chuyển màn" className="fixed right-3 top-1/2 z-30 -translate-y-1/2 md:right-6">
      <ul className="flex flex-col items-center gap-1">
        {LIFT_SCREENS.map((screen, i) => (
          <li key={screen.id}>
            <button
              type="button"
              onClick={() => onSelect(i)}
              aria-label={`Màn ${i + 1}: ${screen.name}`}
              aria-current={i === index ? 'step' : undefined}
              className="flex h-6 w-6 items-center justify-center rounded-pill outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              <span
                aria-hidden="true"
                className={`w-1.5 rounded-pill transition-all duration-200 motion-reduce:transition-none ${i === index ? 'h-5 bg-brand-600' : 'h-1.5 bg-line-strong'}`}
              />
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
