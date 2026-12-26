import * as m from 'framer-motion/m';

import { useRevealVariants } from '~/pages/landing/hooks';

// Chi tiết bên trong một LiftItem (dòng kết quả, bong bóng chat…) hiện lần lượt sau khi mảng cha trồi vào.
// after: order của mảng cha, step: thứ tự trong khối.
export default function LiftReveal({ after, step, className = '', children, as = 'div', ...rest }) {
  const variants = useRevealVariants({ after, step });
  const Tag = m[as];

  return (
    <Tag variants={variants} className={className} {...rest}>
      {children}
    </Tag>
  );
}
