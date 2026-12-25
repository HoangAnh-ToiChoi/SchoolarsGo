// Bọc cả thẻ tin thành link mở tab mới; tin không có link hợp lệ thì chỉ hiện thẻ
export default function NewsLink({ href, className, children }) {
  if (!href) return children;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`${className} rounded-tile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40`}
    >
      {children}
    </a>
  );
}
