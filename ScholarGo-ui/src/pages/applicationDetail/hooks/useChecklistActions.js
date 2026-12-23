import { useState } from 'react';

import { useUploadDocument } from '~/hooks/useProfile';
import { toPayload } from '~/utils/apiPayload';
import { guessDocType, parseChecklist } from '~/pages/applicationDetail/helpers';

// Danh sách giấy tờ của đơn: tick, tải tệp lên rồi gắn vào dòng, gỡ tệp
export function useChecklistActions(id, application, updateApp) {
  const uploadDoc = useUploadDocument();
  const [uploadingIndex, setUploadingIndex] = useState(null);

  const checklist = parseChecklist(application?.checklist);
  const documentsUsed = Array.isArray(application?.documents_used) ? application.documents_used : [];

  const saveItem = (index, patch, extra = {}) => {
    const nextChecklist = checklist.map((item, i) => (i === index ? { ...item, ...patch } : item));
    updateApp.mutate({ id, checklist: nextChecklist, ...extra });
  };

  const toggleItem = (index) => saveItem(index, { done: !checklist[index].done });

  const uploadItem = (index, file) => {
    setUploadingIndex(index);
    uploadDoc.mutate(
      { file, type: guessDocType(checklist[index].item) },
      {
        onSuccess: (res) => {
          const docId = toPayload(res)?.id;
          if (!docId) return;
          saveItem(index, { done: true, document_id: docId }, { documents_used: [...new Set([...documentsUsed, docId])] });
        },
        onSettled: () => setUploadingIndex(null),
      },
    );
  };

  const detachItem = (index) => {
    const docId = checklist[index].document_id;
    saveItem(index, { done: false, document_id: null }, { documents_used: documentsUsed.filter((used) => used !== docId) });
  };

  return { checklist, uploadingIndex, toggleItem, uploadItem, detachItem };
}
