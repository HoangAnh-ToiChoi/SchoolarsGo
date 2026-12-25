import { BIRTH_YEAR_MIN } from '~/pages/profile/constants';

// Năm sinh: bỏ trống hợp lệ (không bắt buộc); có thì là số nguyên từ BIRTH_YEAR_MIN tới năm nay
export function validateBirthYear(value, currentYear) {
  if (value === undefined || value === null || value === '') return '';

  const year = Number(value);
  const inRange = Number.isInteger(year) && year >= BIRTH_YEAR_MIN && year <= currentYear;

  return inRange ? '' : `Năm sinh từ ${BIRTH_YEAR_MIN} đến ${currentYear}`;
}
