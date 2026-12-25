import { motion } from 'framer-motion';

import { useLiftVariants } from '~/pages/landing/hooks';

// Một mảng của màn (tiêu đề, nút, thẻ demo…) bay ra / trồi vào theo thứ tự order.
// Nhận biến thể từ màn cha (initial / center / exit) nên không tự đặt animate.
export default function LiftItem({ order = 0, className = '', children, as = 'div', ...rest }) {
  const variants = useLiftVariants(order);
  const Tag = motion[as];

  return (
    <Tag variants={variants} className={className} {...rest}>
      {children}
    </Tag>
  );
}
