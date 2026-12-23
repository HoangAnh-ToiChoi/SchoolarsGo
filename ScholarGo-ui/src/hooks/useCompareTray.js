import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';

import { compareToggled, MAX_COMPARE, selectCompareItems } from '~/store/slices/comparisonSlice';

// Khay so sánh: thêm / bỏ một học bổng, chặn khi đã đủ số lượng
export function useCompareTray() {
  const dispatch = useDispatch();
  const items = useSelector(selectCompareItems);

  const isCompared = (id) => items.some((item) => item.id === id);

  const toggleCompare = (scholarship) => {
    if (!scholarship?.id) return;
    if (!isCompared(scholarship.id) && items.length >= MAX_COMPARE) {
      toast.error(`Chỉ so sánh tối đa ${MAX_COMPARE} học bổng cùng lúc.`);
      return;
    }

    dispatch(compareToggled(scholarship));
  };

  return { isCompared, toggleCompare };
}
