import { useMemo } from 'react';

import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs';
import CheckList from '~/pages/scholarshipDetail/components/detailTabs/checkList';
import DocumentGrid from '~/pages/scholarshipDetail/components/detailTabs/documentGrid';
import EmptyDetail from '~/pages/scholarshipDetail/components/detailTabs/emptyDetail';
import TextContent from '~/pages/scholarshipDetail/components/detailTabs/textContent';
import EligibilityPanel from '~/pages/scholarshipDetail/components/eligibilityPanel';
import { ELIGIBILITY_VIEW } from '~/pages/scholarshipDetail/constants';
import { buildDetailTabs, summarizeEligibility } from '~/pages/scholarshipDetail/helpers';
import { useEligibility } from '~/pages/scholarshipDetail/hooks';

// Nội dung chi tiết học bổng dạng tab gạch chân UI 2.0 (cuộn ngang mượt trên điện thoại).
// Tab "Bạn có đủ điều kiện?" luôn nằm ngay kế bên "Tổng quan" và hiển thị nhanh tỷ lệ X/Y khi có kết quả.
export default function DetailTabs({ sections, scholarshipId }) {
  const tabs = useMemo(() => buildDetailTabs(sections), [sections]);
  const { view, result } = useEligibility(scholarshipId);
  const summary = view === ELIGIBILITY_VIEW.result ? summarizeEligibility(result?.checks) : null;

  return (
    <div className="flex flex-col gap-4">
      <Tabs defaultValue={tabs[0].id} className="rounded-tile border border-line bg-surface p-5 shadow-tile sm:p-6">
        <TabsList className="h-auto w-full justify-start gap-1 overflow-x-auto rounded-none border-b border-line bg-transparent p-0">
          {tabs.map((tab) => (
            <TabsTrigger
              key={tab.id}
              value={tab.id}
              className="h-11 shrink-0 gap-2 rounded-none border-b-2 border-transparent bg-transparent px-3.5 font-medium text-fg-muted shadow-none transition-colors hover:text-heading data-[state=active]:border-brand-600 data-[state=active]:bg-transparent data-[state=active]:font-semibold data-[state=active]:text-heading data-[state=active]:shadow-none"
            >
              <span>{tab.title}</span>
              {tab.kind === 'eligibility' && summary && summary.total > 0 && (
                <span
                  className={`inline-flex items-center rounded-pill px-2 py-0.5 text-label-sm font-bold ${
                    summary.met === summary.total
                      ? 'bg-open-bg text-open-fg'
                      : 'bg-brand-50 text-brand-600'
                  }`}
                >
                  {summary.met}/{summary.total}
                </span>
              )}
            </TabsTrigger>
          ))}
        </TabsList>

        {tabs.map((tab) => (
          <TabsContent key={tab.id} value={tab.id} className="mt-5 motion-safe:animate-page-in">
            {tab.kind === 'eligibility' ? (
              <EligibilityPanel scholarshipId={scholarshipId} embedded />
            ) : (
              <SectionPanel section={tab} />
            )}
          </TabsContent>
        ))}
      </Tabs>

      {sections.length === 0 && <EmptyDetail />}
    </div>
  );
}

function SectionPanel({ section }) {
  const { id, text, items = [] } = section;

  if (text) return <TextContent>{text}</TextContent>;
  if (items.length === 1) return <TextContent>{items[0]}</TextContent>;
  if (id === 'documents') return <DocumentGrid items={items} />;

  return <CheckList items={items} tone={id === 'benefits' ? 'success' : 'brand'} />;
}
