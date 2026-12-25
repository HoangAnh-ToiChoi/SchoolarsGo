import Reveal from '~/components/common/reveal';
import ScholarshipCard from '~/components/scholarship/scholarshipCard';
import ScholarshipCardSkeleton from '~/components/scholarship/scholarshipCardSkeleton';
import ScholarshipGrid from '~/components/scholarship/scholarshipGrid';
import { SIMILAR_LIMIT, SIMILAR_MESSAGE } from '~/pages/scholarshipDetail/constants';
import { useSimilarScholarships } from '~/pages/scholarshipDetail/hooks';

// Học bổng gần nội dung nhất (GET /scholarships/:id/similar, tối đa 6), trừ học bổng đang xem.
// Đây là phần phụ: lỗi (kể cả hết lượt gọi 429), mất mạng hoặc không có kết quả thì ẩn cả mục, không làm phiền người đọc.
export default function SimilarScholarships({ scholarship }) {
  const { items, isLoading, isError } = useSimilarScholarships(scholarship.id);

  if (isError || (!isLoading && items.length === 0)) return null;

  return (
    <section aria-labelledby="similar-title" className="mt-8">
      <h2 id="similar-title" className="mb-3 text-card-title text-heading">
        Học bổng tương tự
      </h2>
      {isLoading ? (
        <div role="status">
          <span className="sr-only">{SIMILAR_MESSAGE.loading}</span>
          <ScholarshipGrid>
            {Array.from({ length: SIMILAR_LIMIT }, (_, i) => (
              <ScholarshipCardSkeleton key={i} />
            ))}
          </ScholarshipGrid>
        </div>
      ) : (
        <ScholarshipGrid>
          {items.map((s, i) => (
            <Reveal key={s.id} index={i} className="flex">
              <ScholarshipCard scholarship={s} />
            </Reveal>
          ))}
        </ScholarshipGrid>
      )}
    </section>
  );
}
