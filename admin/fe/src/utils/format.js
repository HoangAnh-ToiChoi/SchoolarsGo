import { format } from 'date-fns';
import { vi } from 'date-fns/locale';

export const formatDate = (date, pattern = 'dd/MM/yyyy') => {
  if (!date) return '';
  return format(new Date(date), pattern, { locale: vi });
};

export const formatDateTime = (date) => formatDate(date, 'HH:mm dd/MM/yyyy');

export const formatNumber = (value) => new Intl.NumberFormat('vi-VN').format(value ?? 0);
