import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';

import { useUploadDocument } from '~/hooks/useProfile';
import { toPayload } from '~/utils/apiPayload';
import { findProfileCv, guessDocType, parseChecklist } from '~/pages/applicationDetail/helpers';
import { useUploadCv } from './useUploadCv';

// Danh sách giấy tờ của đơn: gắn sẵn CV từ hồ sơ, tick, tải tệp lên rồi gắn vào dòng, gỡ tệp
export function useChecklistActions(id, application, documents, updateApp) {
  const queryClient = useQueryClient();
  const uploadDoc = useUploadDocument();
  const uploadCv = useUploadCv();
  const autoAttachedRef = useRef(null);
  const [uploadingIndex, setUploadingIndex] = useState(null);

  const checklist = parseChecklist(application?.checklist);
  const documentsUsed = Array.isArray(application?.documents_used) ? application.documents_used : [];

  const withPatch = (items, index, patch) => items.map((item, i) => (i === index ? { ...item, ...patch } : item));
  const saveItem = (index, patch, extra = {}) => updateApp.mutate({ id, checklist: withPatch(checklist, index, patch), ...extra });

  const attachDocument = (index, docId, options) => {
    // Đọc CV mất vài giây, lúc đó người dùng có thể đã tick dòng khác: lấy đơn mới nhất trong cache thay vì bản lúc bấm
    const latest = queryClient.getQueryData(['application', id]) ?? application;
    const checklistNext = withPatch(parseChecklist(latest?.checklist), index, { done: true, document_id: docId });
    const documentsNext = [...new Set([...(latest?.documents_used ?? []), docId])];
    updateApp.mutate({ id, checklist: checklistNext, documents_used: documentsNext }, options);
  };

  // Mỗi lần mở đơn chỉ thử một lần, gọi lỗi cũng không lặp
  const profileCv = findProfileCv({ status: application?.status, checklist, documents });
  useEffect(() => {
    if (!profileCv || uploadingIndex !== null || autoAttachedRef.current === id) return;
    autoAttachedRef.current = id;
    attachDocument(profileCv.index, profileCv.documentId, { onSuccess: () => toast.success('Đã gắn sẵn CV từ hồ sơ của bạn') });
  });

  const toggleItem = (index) => saveItem(index, { done: !checklist[index].done });

  const uploadItem = (index, file) => {
    const type = guessDocType(checklist[index].item);
    const attach = (docId) => docId && attachDocument(index, docId);
    const onSettled = () => setUploadingIndex(null);

    setUploadingIndex(index);
    if (type === 'cv') uploadCv.mutate(file, { onSuccess: ({ document }) => attach(document?.id), onSettled });
    else uploadDoc.mutate({ file, type }, { onSuccess: (res) => attach(toPayload(res)?.id), onSettled });
  };

  const detachItem = (index) => {
    const docId = checklist[index].document_id;
    saveItem(index, { done: false, document_id: null }, { documents_used: documentsUsed.filter((used) => used !== docId) });
  };

  return { checklist, uploadingIndex, toggleItem, uploadItem, detachItem };
}
