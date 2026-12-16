import { GlobeAltIcon } from '@heroicons/react/20/solid';

import { SCHOLARSHIP_PROGRAMS } from '~/pages/landing/constants';

// Dải liệt kê các chương trình và nhóm học bổng phổ biến mà sinh viên Việt Nam thường theo dõi
export default function ProgramStrip() {
  return (
    <section aria-label="Chương trình học bổng tiêu biểu" className="border-b border-line-soft bg-canvas">
      <div className="mx-auto max-w-6xl px-4 py-7 sm:px-6 lg:px-8">
        <p className="text-center text-label font-semibold uppercase tracking-wide text-fg-muted">
          Tổng hợp học bổng du học và trong nước từ nhiều nguồn uy tín
        </p>

        <ul className="mt-4 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
          {SCHOLARSHIP_PROGRAMS.map((program) => (
            <li
              key={program}
              className="inline-flex items-center gap-1.5 rounded-control border border-line bg-surface px-3.5 py-2 text-ui font-semibold text-fg-secondary"
            >
              <GlobeAltIcon className="size-4 shrink-0 text-brand-600" aria-hidden="true" />
              <span>{program}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
