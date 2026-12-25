import { cn } from '~/utils/cn';

// Logo chữ thương hiệu UI 2.0: "Scholars" mực + "Go" đỏ (trên nền tối đổi sang trắng + #FF6B6B)
export default function BrandWordmark({ dark = false, className }) {
  return (
    <span className={cn('inline-flex items-baseline font-extrabold tracking-tight', className)}>
      <span className={dark ? 'text-white' : 'text-heading'}>Scholars</span>
      <span className={dark ? 'text-brand-dark' : 'text-brand-600'}>Go</span>
    </span>
  );
}
