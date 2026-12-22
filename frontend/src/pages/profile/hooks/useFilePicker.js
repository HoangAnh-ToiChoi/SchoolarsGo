import { useRef, useState } from 'react';

// Vùng "kéo thả hoặc bấm để chọn tệp": trạng thái đang kéo và các hàm gắn vào nút, ô input ẩn
export function useFilePicker(onFile) {
  const inputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) onFile(file);
    // Xóa giá trị để chọn lại đúng tệp vừa chọn vẫn kích hoạt onChange
    if (inputRef.current) inputRef.current.value = '';
  };

  const dropZoneProps = {
    onDragOver: (e) => {
      e.preventDefault();
      setIsDragging(true);
    },
    onDragLeave: () => setIsDragging(false),
    onDrop: (e) => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer.files?.[0];
      if (file) onFile(file);
    },
    onClick: () => inputRef.current?.click(),
  };

  return { inputRef, isDragging, dropZoneProps, handleFileChange };
}
