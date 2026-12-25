import { Link } from 'react-router-dom';

import Reveal from '~/components/common/reveal';
import { Button } from '~/components/ui/button';
import { ROUTES } from '~/utils/routes';

// Trang "Của tôi" chưa có gì: icon trong ô tròn, lời hướng dẫn và nút đi tìm học bổng
export default function EmptyState({ icon: Icon, title, description, descriptionClassName = 'max-w-sm', showBrowse = true }) {
  return (
    <Reveal>
      <div className="flex flex-col items-center rounded-tile border border-dashed border-line bg-surface px-6 py-12 text-center shadow-tile">
        <span className="flex size-12 items-center justify-center rounded-pill bg-brand-50 text-brand-600">
          <Icon className="size-6" aria-hidden="true" />
        </span>
        <p className="mt-4 text-block-title text-heading">{title}</p>
        <p className={`mt-1 text-ui text-fg-muted ${descriptionClassName}`}>{description}</p>
        {showBrowse && (
          <Button asChild className="mt-5">
            <Link to={ROUTES.home}>Tìm học bổng</Link>
          </Button>
        )}
      </div>
    </Reveal>
  );
}
