import { cloneElement, useId } from 'react';

// Một ô của form học bổng: nhãn gắn với điều khiển qua htmlFor / id (bấm nhãn là vào ô, trình đọc màn hình đọc đúng tên ô).
// Không bọc điều khiển trong <label>: tên của <select> sẽ dính cả chữ các lựa chọn. Mỗi FormField chứa đúng một điều khiển
export default function FormField({ label, className, children }) {
  const id = useId();

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-label font-semibold text-heading">{label}</label>
      {cloneElement(children, { id })}
    </div>
  );
}
