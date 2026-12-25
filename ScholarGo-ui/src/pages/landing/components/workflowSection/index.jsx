import { WORKFLOW_STEPS } from '~/pages/landing/constants';

// Quy trình 3 bước ngắn gọn giúp người dùng hình dung ngay cách sử dụng ScholarsGo
export default function WorkflowSection() {
  return (
    <section
      id="cach-hoat-dong"
      aria-labelledby="workflow-heading"
      className="scroll-mt-sticky border-b border-line-soft bg-canvas"
    >
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-label font-semibold uppercase tracking-wide text-brand-600">Cách hoạt động</p>
          <h2 id="workflow-heading" className="mt-2 text-page-title text-heading sm:text-landing-section">
            Bắt đầu trong 3 bước rõ ràng
          </h2>
          <p className="mt-3 text-ui-lg text-fg-muted">
            Không cần thiết lập phức tạp — tải CV hoặc tự điền vài thông tin học thuật để nhận danh sách phù hợp ngay.
          </p>
        </div>

        <ol className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3">
          {WORKFLOW_STEPS.map((item) => (
            <li
              key={item.step}
              className="flex min-w-0 flex-col rounded-tile border border-line bg-surface p-6 shadow-tile"
            >
              <span className="inline-flex size-9 items-center justify-center rounded-inner bg-brand-50 text-ui-lg font-bold text-brand-600">
                {item.step}
              </span>
              <h3 className="mt-4 break-words text-card-title text-heading">{item.title}</h3>
              <p className="mt-2 text-ui-lg text-fg-muted">{item.description}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
