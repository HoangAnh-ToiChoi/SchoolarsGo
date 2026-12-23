export const NOTIFICATION_COLUMNS = [{ label: 'Người nhận' }, { label: 'Loại' }, { label: 'Học bổng' }, { label: 'Gửi lúc' }, { label: 'Đã đọc' }];

export const TYPE_LABELS = { deadline: 'Nhắc hạn nộp', new_match: 'Học bổng phù hợp' };

const typeOptions = Object.entries(TYPE_LABELS).map(([value, label]) => ({ value, label }));
export const NOTIFICATION_SELECTS = [{ key: 'type', label: 'Mọi loại', options: typeOptions }];
