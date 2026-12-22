import { AnimatePresence, motion } from 'framer-motion';

// Khung đóng đinh cả khung nhìn: chỉ màn đang chọn được gắn vào cây. Đổi màn thì màn cũ chạy biến thể exit
// (các mảng bay đi), màn mới chạy initial → center cùng lúc (các mảng trồi vào sau một nhịp trễ).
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
