import { APPLICATION_STATUS_LABELS } from '~/utils/applicationStatus';

export const APPLICATION_COLUMNS = [
  { label: 'Sinh viên' }, { label: 'Học bổng' }, { label: 'Trạng thái' }, { label: 'Hạn nộp' }, { label: 'Cập nhật' },
];

const statusOptions = Object.entries(APPLICATION_STATUS_LABELS).map(([value, label]) => ({ value, label }));
export const APPLICATION_SELECTS = [{ key: 'status', label: 'Mọi trạng thái', options: statusOptions }];

export const STATUS_BADGE = {
  draft: 'neutral', submitted: 'domestic', under_review: 'soon', interview: 'soon', accepted: 'open', rejected: 'urgent', withdrawn: 'neutral',
};
