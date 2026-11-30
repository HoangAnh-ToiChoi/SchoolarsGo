import { WORKFLOW_STEPS } from '~/pages/home/constants';

// Hướng dẫn 3 bước sử dụng ScholarsGo dành cho người dùng mới
export default function StepsSection() {
  return (
    <section aria-labelledby="steps-heading" className="min-w-0 space-y-4">
      <h2 id="steps-heading" className="text-card-title text-heading sm:text-page-title">
        Bắt đầu chỉ với 3 bước
      </h2>

      <ol className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {WORKFLOW_STEPS.map((item) => (
          <li
            key={item.step}
            className="min-w-0 rounded-tile border border-line bg-surface p-5 shadow-tile"
          >
            <span className="inline-flex size-8 items-center justify-center rounded-inner bg-brand-50 text-ui font-bold text-brand-600">
              {item.step}
            </span>
            <h3 className="mt-3 text-block-title text-heading">{item.title}</h3>
            <p className="mt-1.5 text-ui text-fg-muted">{item.description}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
