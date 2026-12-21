import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs';
import CheckList from '~/pages/scholarshipDetail/components/detailTabs/checkList';
import DocumentGrid from '~/pages/scholarshipDetail/components/detailTabs/documentGrid';
import EmptyDetail from '~/pages/scholarshipDetail/components/detailTabs/emptyDetail';
import TextContent from '~/pages/scholarshipDetail/components/detailTabs/textContent';

// Nội dung chi tiết học bổng dạng tab gạch chân UI 2.0 (cuộn ngang mượt trên điện thoại).
export default function DetailTabs({ sections }) {
  if (sections.length === 0) return <EmptyDetail />;

  return (
    <Tabs defaultValue={sections[0].id} className="rounded-tile border border-line bg-surface p-5 shadow-tile sm:p-6">
      <TabsList className="h-auto w-full justify-start gap-1 overflow-x-auto rounded-none border-b border-line bg-transparent p-0">
        {sections.map((section) => (
          <TabsTrigger
            key={section.id}
            value={section.id}
            className="h-11 shrink-0 rounded-none border-b-2 border-transparent bg-transparent px-3.5 font-medium text-fg-muted shadow-none transition-colors hover:text-heading data-[state=active]:border-brand-600 data-[state=active]:bg-transparent data-[state=active]:font-semibold data-[state=active]:text-heading data-[state=active]:shadow-none"
          >
            {section.title}
          </TabsTrigger>
        ))}
      </TabsList>

      {sections.map((section) => (
        <TabsContent key={section.id} value={section.id} className="mt-5">
          <SectionPanel section={section} />
        </TabsContent>
      ))}
    </Tabs>
  );
}

function SectionPanel({ section }) {
  const { id, text, items = [] } = section;

  if (text) return <TextContent>{text}</TextContent>;
  if (items.length === 1) return <TextContent>{items[0]}</TextContent>;
  if (id === 'documents') return <DocumentGrid items={items} />;

  return <CheckList items={items} tone={id === 'benefits' ? 'success' : 'brand'} />;
}
