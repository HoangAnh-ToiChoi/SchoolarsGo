export const INGESTION_COLUMNS = [
  { label: 'Nguồn' }, { label: 'Bắt đầu' }, { label: 'Đọc được', isRight: true }, { label: 'Thêm mới', isRight: true },
  { label: 'Cập nhật', isRight: true }, { label: 'Bị loại', isRight: true }, { label: 'Kết quả' },
];

export const INGESTION_SELECTS = [
  { key: 'result', label: 'Mọi kết quả', options: [{ value: 'ok', label: 'Thành công' }, { value: 'failed', label: 'Có lỗi' }] },
];
