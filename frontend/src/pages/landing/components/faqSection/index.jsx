import { ChevronDownIcon } from '@heroicons/react/20/solid';

import { FAQ_ITEMS } from '~/pages/landing/constants';

// Câu hỏi thường gặp dùng thẻ gốc <details>/<summary> cho hỗ trợ bàn phím và trình đọc màn hình tự nhiên
export default function FaqSection() {
  return (
    <section
      id="cau-hoi"
      aria-labelledby="faq-heading"
      className="scroll-mt-sticky border-b border-line-soft bg-canvas"
    >
      <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
        <div className="text-center">
          <p className="text-label font-semibold uppercase tracking-wide text-brand-600">Câu hỏi thường gặp</p>
          <h2 id="faq-heading" className="mt-2 text-page-title text-heading sm:text-landing-section">
            Giải đáp nhanh trước khi bắt đầu
          </h2>
        </div>

        <div className="mt-8 space-y-3">
          {FAQ_ITEMS.map((item) => (
            <details
              key={item.question}
              className="group rounded-tile border border-line bg-surface shadow-tile"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-tile px-5 py-4 text-left text-block-title text-heading outline-none transition-colors duration-150 hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring/40 [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 break-words">{item.question}</span>
                <ChevronDownIcon
                  className="size-5 shrink-0 text-fg-muted transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none"
                  aria-hidden="true"
                />
              </summary>
              <div className="border-t border-line-soft px-5 py-4 text-ui-lg text-fg-secondary">
                {item.answer}
              </div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
