import { useState } from 'react';
import {
  BellAlertIcon,
  CheckCircleIcon,
  ClockIcon,
  DocumentTextIcon,
  ShieldCheckIcon,
  SparklesIcon,
} from '@heroicons/react/20/solid';

import { Badge } from '~/components/ui/badge';
import { SHOWCASE_TABS } from '~/pages/landing/constants';

const TAB_ICONS = {
  recommend: SparklesIcon,
  cv: DocumentTextIcon,
  eligibility: ShieldCheckIcon,
};

function RecommendPreview({ tab }) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {tab.items.map((item) => (
        <div key={item.title} className="min-w-0 rounded-inner border border-line bg-surface p-4 shadow-tile">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="break-words text-block-title text-heading">{item.title}</p>
              <p className="mt-1 text-label text-fg-muted">{item.meta}</p>
            </div>
            <Badge variant={item.deadlineTone}>{item.score} phù hợp</Badge>
          </div>
          <ul className="mt-3 space-y-1.5 border-t border-line-soft pt-3">
            {item.reasons.map((reason) => (
              <li key={reason} className="flex min-w-0 items-start gap-2 text-ui text-fg-secondary">
                <CheckCircleIcon className="mt-0.5 size-4 shrink-0 text-open-fg" aria-hidden="true" />
                <span className="min-w-0 break-words">{reason}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function CvPreview({ tab }) {
  return (
    <div className="overflow-hidden rounded-inner border border-line bg-surface">
      <div className="hidden grid-cols-12 gap-3 border-b border-line-soft bg-canvas px-4 py-2.5 text-label font-semibold text-fg-muted sm:grid">
        <span className="col-span-4">Trường hồ sơ</span>
        <span className="col-span-3">Hiện tại</span>
        <span className="col-span-4">Đọc từ CV</span>
        <span className="col-span-1 text-right">Dùng</span>
      </div>
      <ul className="divide-y divide-line-soft">
        {tab.rows.map((row) => (
          <li key={row.field} className="grid grid-cols-1 gap-1.5 px-4 py-3 sm:grid-cols-12 sm:items-center sm:gap-3">
            <span className="min-w-0 break-words text-ui font-semibold text-fg sm:col-span-4">{row.field}</span>
            <span className="min-w-0 break-words text-ui text-fg-muted sm:col-span-3">
              <span className="font-medium text-fg-soft sm:hidden">Hiện tại: </span>
              {row.current}
            </span>
            <span className="min-w-0 break-words text-ui font-semibold text-brand-600 sm:col-span-4">
              <span className="font-medium text-fg-soft sm:hidden">Từ CV: </span>
              {row.extracted}
            </span>
            <span className="flex sm:col-span-1 sm:justify-end">
              <Badge variant={row.selected ? 'open' : 'neutral'}>{row.selected ? 'Chọn' : 'Bỏ'}</Badge>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function EligibilityPreview({ tab }) {
  return (
    <div className="space-y-3">
      <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {tab.checks.map((item) => {
          const isPass = item.status === 'pass';
          const Icon = isPass ? CheckCircleIcon : ClockIcon;
          const iconTone = isPass ? 'text-open-fg' : 'text-soon-fg';
          return (
            <li key={item.label} className="flex min-w-0 items-start justify-between gap-3 rounded-inner border border-line bg-surface p-3.5">
              <div className="flex min-w-0 items-start gap-2.5">
                <Icon className={`mt-0.5 size-4 shrink-0 ${iconTone}`} aria-hidden="true" />
                <div className="min-w-0">
                  <p className="break-words text-ui font-semibold text-fg">{item.label}</p>
                  <p className="mt-0.5 break-words text-label text-fg-muted">{item.detail}</p>
                </div>
              </div>
              <Badge variant={isPass ? 'open' : 'soon'} className="shrink-0">{item.statusText}</Badge>
            </li>
          );
        })}
      </ul>

      <div className="flex min-w-0 items-start gap-2.5 rounded-inner border border-brand-200 bg-brand-50 px-4 py-3 text-ui text-brand-700">
        <BellAlertIcon className="mt-0.5 size-4 shrink-0 text-brand-600" aria-hidden="true" />
        <p className="min-w-0 break-words font-medium">{tab.alertNote}</p>
      </div>
    </div>
  );
}

// Cửa sổ xem thử giao diện ứng dụng có 3 tab tương tác thực tế ngay trên Landing Page
export default function ProductShowcase() {
  const [activeId, setActiveId] = useState(SHOWCASE_TABS[0].id);
  const activeTab = SHOWCASE_TABS.find((t) => t.id === activeId) ?? SHOWCASE_TABS[0];

  return (
    <div className="mx-auto max-w-5xl overflow-hidden rounded-tile border border-line bg-canvas shadow-menu">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-surface px-4 py-3 sm:px-5">
        <div role="tablist" aria-label="Xem thử tính năng ScholarsGo" className="flex flex-wrap items-center gap-1.5">
          {SHOWCASE_TABS.map((tab) => {
            const Icon = TAB_ICONS[tab.id];
            const selected = tab.id === activeTab.id;
            const toneClass = selected
              ? 'bg-brand-600 text-white shadow-tile'
              : 'bg-canvas text-fg-secondary hover:bg-hover hover:text-fg';
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`showcase-tab-${tab.id}`}
                aria-selected={selected}
                aria-controls={`showcase-panel-${tab.id}`}
                onClick={() => setActiveId(tab.id)}
                className={`inline-flex h-filter items-center gap-1.5 rounded-control px-3 text-ui font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 ${toneClass}`}
              >
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <Badge variant="brand" className="shrink-0">{activeTab.statusBadge}</Badge>
      </div>

      <div
        role="tabpanel"
        id={`showcase-panel-${activeTab.id}`}
        aria-labelledby={`showcase-tab-${activeTab.id}`}
        className="space-y-4 p-4 sm:p-6"
      >
        <div className="min-w-0 space-y-1">
          <p className="break-words text-block-title text-heading">{activeTab.windowTitle}</p>
          <p className="text-ui text-fg-muted">{activeTab.summary}</p>
        </div>

        {activeTab.id === 'recommend' && <RecommendPreview tab={activeTab} />}
        {activeTab.id === 'cv' && <CvPreview tab={activeTab} />}
        {activeTab.id === 'eligibility' && <EligibilityPreview tab={activeTab} />}
      </div>
    </div>
  );
}
