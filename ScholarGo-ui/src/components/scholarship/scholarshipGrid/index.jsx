import { cn } from '~/utils/cn';

// Lưới thẻ học bổng dùng chung UI 2.0: thẻ rộng tối thiểu 270px (khớp bản vẽ), tự co trên 360/390px
export default function ScholarshipGrid({ className, children }) {
  return <div className={cn('grid grid-cols-[repeat(auto-fill,minmax(min(270px,100%),1fr))] gap-5', className)}>{children}</div>;
}
