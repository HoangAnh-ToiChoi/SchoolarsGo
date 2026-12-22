import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { FOR_YOU_KEY } from '~/hooks/useForYou';
import { RECOMMEND_KEY } from '~/hooks/useRecommend';
import { buildCvSummary, mapCvError, validateCvFile } from '~/pages/profile/helpers';
import { profileService } from '~/services/profile.service';
import { toPayload } from '~/utils/apiPayload';
import { ELIGIBILITY_KEY } from '~/utils/constants';

function isAbortError(error, signal) {
  return Boolean(signal?.aborted || error?.code === 'ERR_CANCELED' || error?.name === 'CanceledError');
}

// Tải CV lên là xong: backend đọc bằng AI rồi ghi thẳng vào hồ sơ, hộp thoại chỉ báo lại những gì đã ghi
export function useCvAutofill(onApplied) {
  const queryClient = useQueryClient();
  const abortRef = useRef(null);
  const fileRef = useRef(null);

  const [isOpen, setIsOpen] = useState(false);
  const [phase, setPhase] = useState('idle');
  const [fileName, setFileName] = useState('');
  const [fileError, setFileError] = useState('');
  const [apiError, setApiError] = useState(null);
  const [summary, setSummary] = useState({ rows: [], fields: [], skills: [] });

  useEffect(() => () => abortRef.current?.abort(), []);

  const reset = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    fileRef.current = null;
    setPhase('idle');
    setFileName('');
    setFileError('');
    setApiError(null);
    setSummary({ rows: [], fields: [], skills: [] });
  };

  const open = () => {
    reset();
    setIsOpen(true);
  };

  const close = () => {
    reset();
    setIsOpen(false);
  };

  const handleOpenChange = (nextOpen) => {
    if (!nextOpen && phase === 'uploading') return;
    if (!nextOpen) close();
    else setIsOpen(true);
  };

  // Hồ sơ đổi thì điều kiện, gợi ý và thứ tự ưu tiên ở trang Khám phá đều phải tính lại
  const refreshAfterSave = (extracted) => {
    queryClient.invalidateQueries({ queryKey: ['profile'] });
    queryClient.invalidateQueries({ queryKey: ELIGIBILITY_KEY });
    queryClient.invalidateQueries({ queryKey: RECOMMEND_KEY });
    queryClient.invalidateQueries({ queryKey: FOR_YOU_KEY });
    onApplied?.(Object.keys(extracted));
  };

  async function submitFile(file) {
    const check = validateCvFile(file);
    if (!check.valid) {
      setFileError(check.error);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    fileRef.current = file;

    setFileName(file.name);
    setFileError('');
    setApiError(null);
    setPhase('uploading');

    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await profileService.parseCv(formData, controller.signal);
      if (controller.signal.aborted) return;

      const extracted = toPayload(response)?.extracted ?? {};
      setSummary(buildCvSummary(extracted));
      refreshAfterSave(extracted);
      setPhase('saved');
    } catch (error) {
      if (isAbortError(error, controller.signal)) return;
      setApiError(mapCvError(error));
      setPhase('error');
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
    }
  }

  const cancelUpload = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setPhase('idle');
    setApiError(null);
  };

  const retry = () => {
    if (fileRef.current) submitFile(fileRef.current);
    else setPhase('idle');
  };

  const pickAnother = () => {
    setApiError(null);
    setFileError('');
    setPhase('idle');
  };

  return {
    isOpen, phase, fileName, fileError, apiError, summary,
    open, close, handleOpenChange, submitFile, cancelUpload, retry, pickAnother,
  };
}
