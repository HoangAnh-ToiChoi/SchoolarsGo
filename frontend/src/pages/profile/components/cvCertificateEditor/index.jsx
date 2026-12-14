import { PlusIcon, TrashIcon } from '@heroicons/react/20/solid';

import { Button } from '~/components/ui/button';
import { CONTROL_CLASS, CV_MAX_CERTIFICATES } from '~/pages/profile/constants';
import { createCertificateRowId } from '~/pages/profile/helpers';
import { cn } from '~/utils/cn';

export default function CvCertificateEditor({ value = [], onChange }) {
  const items = Array.isArray(value) ? value : [];

  const updateItem = (index, field, nextVal) => {
    const next = items.map((item, i) => (i === index ? { ...item, [field]: nextVal } : item));
    onChange(next);
  };

  const removeItem = (index) => {
    onChange(items.filter((_, i) => i !== index));
  };

  const addItem = () => {
    if (items.length >= CV_MAX_CERTIFICATES) return;
    onChange([...items, { _id: createCertificateRowId(), type: '', score: '', level: '' }]);
  };

  return (
    <div className="space-y-2">
      {items.length === 0 ? (
        <p className="text-label text-fg-muted">Chưa có chứng chỉ nào được trích xuất.</p>
      ) : (
        items.map((item, index) => (
          <div key={item._id ?? index} className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)_minmax(0,0.8fr)_auto] sm:items-center">
            <input
              type="text"
              value={item.type ?? ''}
              onChange={(e) => updateItem(index, 'type', e.target.value)}
              placeholder="Loại (IELTS, TOEIC...)"
              aria-label={`Loại chứng chỉ ${index + 1}`}
              className={cn(CONTROL_CLASS, 'h-control text-label')}
            />
            <input
              type="number"
              step="0.5"
              min="0"
              value={item.score ?? ''}
              onChange={(e) => updateItem(index, 'score', e.target.value)}
              placeholder="Điểm"
              aria-label={`Điểm chứng chỉ ${index + 1}`}
              className={cn(CONTROL_CLASS, 'h-control text-label')}
            />
            <input
              type="text"
              value={item.level ?? ''}
              onChange={(e) => updateItem(index, 'level', e.target.value)}
              placeholder="Mức (B2...)"
              aria-label={`Mức chứng chỉ ${index + 1}`}
              className={cn(CONTROL_CLASS, 'h-control text-label')}
            />
            <button
              type="button"
              onClick={() => removeItem(index)}
              aria-label={`Xóa chứng chỉ ${index + 1}`}
              className="flex h-control w-10 items-center justify-center rounded-control border border-line text-fg-muted transition-colors hover:bg-urgent-bg hover:text-urgent-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
            >
              <TrashIcon className="size-4" aria-hidden="true" />
            </button>
          </div>
        ))
      )}

      {items.length < CV_MAX_CERTIFICATES && (
        <Button type="button" variant="outline" onClick={addItem} className="h-control gap-1.5 text-label">
          <PlusIcon className="size-3.5" aria-hidden="true" />
          Thêm chứng chỉ
        </Button>
      )}
    </div>
  );
}
