import { forwardRef } from 'react';

import { cn } from '~/utils/cn';

/**
 * Dải đầu trang tự bù padding của layout cha (UserLayout: px-4 py-6 sm:px-6).
 * Tự động áp dụng lề âm để tràn hết bề ngang vùng nội dung và chạm đỉnh layout, đồng thời
 * bù đắp padding ngang tương ứng để nội dung bên trong thẳng hàng với trang.
 */
const PageBand = forwardRef(function PageBand(
  { as: Component = 'div', className, children, ...props },
  ref
) {
  return (
    <Component
      ref={ref}
      className={cn(
        '-mx-4 -mt-6 sm:-mx-6 px-4 sm:px-6',
        className
      )}
      {...props}
    >
      {children}
    </Component>
  );
});

export { PageBand };
export default PageBand;
