import toast from 'react-hot-toast';

import { useDeleteDocument } from '~/hooks/useProfile';
import { safeUrl } from '~/utils/security';

// Link tệp đi qua safeUrl: không mở / tải khi không phải http, https (dữ liệu từ server nhưng vẫn phòng thủ)
function getSafeFileUrl(doc) {
  const raw = doc.url || doc.file_url;
  if (!raw) {
    toast.error('Tệp này chưa có đường dẫn tải');
    return undefined;
  }

  const url = safeUrl(raw);
  if (!url) toast.error('Không mở được tệp: đường dẫn không hợp lệ');
  return url;
}

function viewDocument(doc) {
  const url = getSafeFileUrl(doc);
  if (url) window.open(url, '_blank', 'noopener,noreferrer');
}

function downloadDocument(doc) {
  const url = getSafeFileUrl(doc);
  if (!url) return;

  const link = document.createElement('a');
  link.href = url;
  link.download = doc.file_name || 'document';
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// Thao tác trên một tài liệu đã lưu: xem, tải (báo toast khi thiếu hoặc sai đường dẫn), xóa
export function useDocumentActions() {
  const deleteDoc = useDeleteDocument();

  return {
    viewDocument,
    downloadDocument,
    removeDocument: (id) => deleteDoc.mutate(id),
    isDeleting: deleteDoc.isPending,
  };
}
