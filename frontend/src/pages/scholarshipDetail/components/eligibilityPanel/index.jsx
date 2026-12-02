import { Link } from 'react-router-dom';

import { Button } from '~/components/ui/button';
import { Card } from '~/components/ui/card';
import { Skeleton } from '~/components/ui/skeleton';
import EligibilityList from '~/pages/scholarshipDetail/components/eligibilityList';
import { ELIGIBILITY_SKELETON_ROWS } from '~/pages/scholarshipDetail/constants';
import { useEligibility } from '~/pages/scholarshipDetail/hooks';

// Khối "Bạn có đủ điều kiện?" ở cột phụ trang chi tiết. 4 trạng thái: khách (mời đăng nhập), đang tải,
// lỗi (thử lại), có kết quả. "Rỗng" ở đây là hồ sơ chưa điền: mọi dòng "Chưa rõ" kèm link bổ sung hồ sơ.
export default function EligibilityPanel({ scholarshipId }) {
  const { isAuthenticated, loginPath, result, isLoading, isError, refetch } = useEligibility(scholarshipId);

  return (
    <Card role="region" aria-labelledby="eligibilityTitle" className="p-5">
      <h2 id="eligibilityTitle" className="text-block-title text-heading">
        Bạn có đủ điều kiện?
      </h2>

      {!isAuthenticated && (
        <>
          <p className="mt-1 text-label text-fg-muted">So hồ sơ của bạn với yêu cầu bậc học, GPA, IELTS, quốc tịch và tuổi.</p>
          <Button asChild variant="outline" className="mt-4 h-10 w-full text-sm">
            <Link to={loginPath}>Đăng nhập để kiểm tra</Link>
          </Button>
        </>
      )}

      {isLoading && (
        <div aria-hidden="true" className="mt-3 flex flex-col gap-3">
          {Array.from({ length: ELIGIBILITY_SKELETON_ROWS }, (_, i) => (
            <Skeleton key={i} className="h-9 w-full rounded-inner" />
          ))}
        </div>
      )}

      {isError && !result && (
        <div role="alert">
          <p className="mt-1 text-label text-fg-muted">Không tải được kết quả xét điều kiện.</p>
          <Button type="button" variant="outline" onClick={() => refetch()} className="mt-4 h-10 w-full text-sm">
            Thử lại
          </Button>
        </div>
      )}

      {result && <EligibilityList result={result} />}
    </Card>
  );
}
