import SlowLoading from '~/components/common/slowLoading';
import { Button } from '~/components/ui/button';
import { useSlowLoading } from '~/hooks/useSlowLoading';
import { AUTH_SLOW_MS } from '~/utils/constants';

// Nút gửi của các trang Auth, chờ quá 3 giây thì báo máy chủ phản hồi chậm ngay dưới nút
export default function AuthSubmit({
  isPending,
  disabled = false,
  label,
  pendingLabel,
  slowMessage = 'Máy chủ đang xử lý chậm hơn bình thường, vui lòng đợi thêm chút…',
}) {
  const isSlow = useSlowLoading(isPending, AUTH_SLOW_MS);

  return (
    <>
      <Button type="submit" loading={isPending} disabled={disabled} className="mt-2 w-full">
        {isPending ? pendingLabel : label}
      </Button>
      {isSlow && <SlowLoading message={slowMessage} />}
    </>
  );
}
