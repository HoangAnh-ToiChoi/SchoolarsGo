import { useEffect, useRef, useState } from 'react';

import { useUpdateProfile } from '~/hooks/useProfile';
import {
  buildCvDiffRows,
  buildCvUpdatePayload,
  mapCvError,
  validateCvFile,
} from '~/pages/profile/helpers';
import { profileService } from '~/services/profile.service';
import { toPayload } from '~/utils/apiPayload';

function isAbortError(error, signal) {
  return Boolean(signal?.aborted || error?.code === 'ERR_CANCELED' || error?.name === 'CanceledError');
}

export function useCvAutofill(profile, onApplied) {
  const updateProfile = useUpdateProfile();
  const abortRef = useRef(null);
  const fileRef = useRef(null);

  const [isOpen, setIsOpen] = useState(false);
  const [phase, setPhase] = useState('idle');
  const [fileName, setFileName] = useState('');
  const [fileError, setFileError] = useState('');
  const [apiError, setApiError] = useState(null);
  const [rows, setRows] = useState([]);
  const [validationErrors, setValidationErrors] = useState({});

  useEffect(() => () => abortRef.current?.abort(), []);

  const resetDraft = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    fileRef.current = null;
    setPhase('idle');
    setFileName('');
    setFileError('');
    setApiError(null);
    setRows([]);
    setValidationErrors({});
  };

  const open = () => {
    resetDraft();
    setIsOpen(true);
  };

  const close = () => {
    resetDraft();
    setIsOpen(false);
  };

  const handleOpenChange = (nextOpen) => {
    if (!nextOpen && updateProfile.isPending) return;
    if (!nextOpen) close();
    else setIsOpen(true);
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
    setValidationErrors({});
    setPhase('uploading');

    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await profileService.parseCv(formData, controller.signal);
      if (controller.signal.aborted) return;

      setRows(buildCvDiffRows(profile, toPayload(response) ?? {}));
      setPhase('review');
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

  const toggleRow = (key) => {
    setRows((prev) => prev.map((row) => (row.key === key ? { ...row, checked: !row.checked } : row)));
    setValidationErrors((prev) => ({ ...prev, [key]: '', _form: '' }));
  };

  const updateRowValue = (key, value) => {
    setRows((prev) => prev.map((row) => (row.key === key ? { ...row, value } : row)));
    setValidationErrors((prev) => ({ ...prev, [key]: '', _form: '' }));
  };

  const saveSelected = () => {
    const { errors, payload } = buildCvUpdatePayload(rows);
    if (!payload) {
      setValidationErrors(errors);
      return;
    }
    setValidationErrors({});
    updateProfile.mutate(payload, {
      onSuccess: () => {
        onApplied?.(Object.keys(payload));
        close();
      },
      onError: (error) => {
        setValidationErrors((prev) => ({ ...prev, _form: error?.message || 'Lưu hồ sơ thất bại. Vui lòng thử lại.' }));
      },
    });
  };

  return {
    isOpen, phase, fileName, fileError, apiError, rows, validationErrors,
    isSaving: updateProfile.isPending,
    open, close, handleOpenChange, submitFile, cancelUpload, retry, pickAnother,
    toggleRow, updateRowValue, saveSelected,
  };
}
