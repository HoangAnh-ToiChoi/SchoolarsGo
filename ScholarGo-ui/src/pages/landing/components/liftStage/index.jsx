import { AnimatePresence, motion } from 'framer-motion';

// Màn đang bay đi nằm TRÊN màn mới (người xem thấy màn cũ bị nhấc khỏi màn mới, không chui xuống dưới)
// và không nhận chuột, để nút của màn mới bấm được ngay. Đặt tức thì, không chuyển tiếp.
const SECTION_VARIANTS = {
  initial: { zIndex: 0 },
  center: { zIndex: 0, pointerEvents: 'auto' },
  exit: { zIndex: 1, pointerEvents: 'none', transition: { duration: 0 } },
};

// Khung đóng đinh cả khung nhìn: chỉ màn đang chọn được gắn vào cây. Đổi màn thì màn cũ chạy biến thể exit
// (các mảng bay đi), màn mới chạy initial → center cùng lúc (các mảng trồi vào sau một nhịp trễ).
// Mọi phần nhìn thấy của một màn phải nằm trong LiftItem: phần đứng yên sẽ nằm lại tới khi màn cũ gỡ hẳn.
export default function LiftStage({ screens, index }) {
  const current = screens[index];
  const Screen = current.Component;

  return (
    <div className="relative h-full w-full overflow-hidden">
      <AnimatePresence initial={false}>
        <motion.section
          key={current.id}
          id={current.id}
          aria-label={current.name}
          variants={SECTION_VARIANTS}
          initial="initial"
          animate="center"
          exit="exit"
          className="absolute inset-0"
        >
          <Screen />
        </motion.section>
      </AnimatePresence>
    </div>
  );
}
