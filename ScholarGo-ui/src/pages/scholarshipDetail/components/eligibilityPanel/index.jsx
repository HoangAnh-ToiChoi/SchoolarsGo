import { Link } from 'react-router-dom';

import { Button } from '~/components/ui/button';
import { Card } from '~/components/ui/card';
import { Skeleton } from '~/components/ui/skeleton';
import SlowLoading from '~/components/common/slowLoading';
import EligibilityList from '~/pages/scholarshipDetail/components/eligibilityList';
import { ELIGIBILITY_MESSAGE, ELIGIBILITY_SKELETON_ROWS, ELIGIBILITY_VIEW } from '~/pages/scholarshipDetail/constants';
import { useEligibility } from '~/pages/scholarshipDetail/hooks';

// Khối "Bạn có đủ điều kiện?" ở trang chi tiết (nhúng trong DetailTabs hoặc đứng độc lập dạng Card).
// Trạng thái: khách (mời đăng nhập), đang tải (quá 5 giây thì báo chậm), chờ mạng, lỗi (thử lại), có kết quả.
export default function EligibilityPanel({ scholarshipId, embedded = false }) {
  const { view, isSlow, loginPath, result, refetch } = useEligibility(scholarshipId);

  const content = (
    <>
      <h2 id="eligibilityTitle" className={embedded ? 'sr-only' : 'text-block-title text-heading'}>
        Bạn có đủ điều kiện?
      </h2>

      {view === ELIGIBILITY_VIEW.guest && (
        <>
          <p className="mt-1.5 text-ui text-fg-muted">So hồ sơ của bạn với yêu cầu bậc học, GPA, IELTS, quốc tịch và tuổi.</p>
          <Button asChild variant="outline" className="mt-4">
            <Link to={loginPath}>Đăng nhập để kiểm tra</Link>
          </Button>
        </>
      )}

      {view === ELIGIBILITY_VIEW.loading && (
        <>
          <div role="status" className="mt-3 flex flex-col gap-3">
            <span className="sr-only">{ELIGIBILITY_MESSAGE.loading}</span>
            {Array.from({ length: ELIGIBILITY_SKELETON_ROWS }, (_, i) => (
              <Skeleton key={i} aria-hidden="true" className="h-9 w-full rounded-inner" />
            ))}
          </div>
          {isSlow && (
            <div className="mt-3">
              <SlowLoading />
            </div>
          )}
        </>
      )}

      {view === ELIGIBILITY_VIEW.offline && (
        <p role="status" className="mt-1.5 text-ui text-fg-muted">{ELIGIBILITY_MESSAGE.offline}</p>
      )}

      {view === ELIGIBILITY_VIEW.error && (
        <div role="alert">
          <p className="mt-1.5 text-ui text-fg-muted">{ELIGIBILITY_MESSAGE.error}</p>
          <Button type="button" variant="outline" onClick={() => refetch()} className="mt-4">
            Thử lại
          </Button>
        </div>
      )}

      {view === ELIGIBILITY_VIEW.result && <EligibilityList result={result} />}
    </>
  );

  if (embedded) {
    return (
      <div role="region" aria-labelledby="eligibilityTitle">
        {content}
      </div>
    );
  }

  return (
    <Card role="region" aria-labelledby="eligibilityTitle" className="p-5">
      {content}
    </Card>
  );
}
