import { Link } from 'react-router-dom';

import { Button } from '~/components/ui/button';
import LiftItem from '~/pages/landing/components/liftItem';
import { SCREEN_ACTIONS, SCREEN_COPY } from '~/pages/landing/constants';
import { useLift } from '~/pages/landing/hooks';

// Nút phụ ẩn trên điện thoại cho màn vừa một khung nhìn
function SecondaryAction({ action, onNext }) {
  if (action.next) {
    return (
      <Button type="button" variant="outline" size="lg" onClick={onNext} className="hidden px-6 sm:inline-flex">
        {action.label}
      </Button>
    );
  }
  return (
    <Button asChild variant="outline" size="lg" className="hidden px-6 sm:inline-flex">
      <Link to={action.to}>{action.label}</Link>
    </Button>
  );
}

// Khối chữ của một màn: nhãn (có số chặng với màn 1–5), tiêu đề có một cụm nghiêng đỏ, đoạn mô tả, hai nút.
// Mỗi phần là một mảng bay riêng: nhãn bay trước, nút bay sau. orderBase dời cả khối nếu màn muốn demo bay trước.
export default function ScreenText({ id, orderBase = 0, size = 'md' }) {
  const { next } = useLift();
  const copy = SCREEN_COPY[id];
  const actions = SCREEN_ACTIONS[id];
  const titleSize = size === 'lg'
    ? 'text-page-title sm:text-hero-title lg:text-landing-hero xl:text-landing-lift'
    : 'text-page-title sm:text-hero-title lg:text-landing-hero xl:text-landing-lift';

  return (
    <div className="flex min-w-0 max-w-xl flex-col gap-3 lg:gap-5 xl:gap-6">
      <LiftItem order={orderBase} as="p" className="text-ui font-bold text-brand-600 lg:text-ui-lg">
        {copy.step ? `${copy.step}. ${copy.label}` : copy.label}
      </LiftItem>
      <LiftItem order={orderBase} as="h1" className={`${titleSize} text-balance break-words text-heading`}>
        {copy.title} <span className="font-display font-semibold italic tracking-normal text-brand-600">{copy.accent}</span>
      </LiftItem>
      <LiftItem order={orderBase + 1} as="p" className="line-clamp-3 max-w-lg text-ui text-fg-muted lg:line-clamp-none lg:text-body [@media(max-height:700px)_and_(max-width:767px)]:hidden">
        {copy.body}
      </LiftItem>
      <LiftItem order={orderBase + 2} className="flex flex-wrap items-center gap-3">
        <Button asChild size="lg" className="px-6">
          <Link to={actions.primary.to}>{actions.primary.label}</Link>
        </Button>
        <SecondaryAction action={actions.secondary} onNext={next} />
      </LiftItem>
    </div>
  );
}
