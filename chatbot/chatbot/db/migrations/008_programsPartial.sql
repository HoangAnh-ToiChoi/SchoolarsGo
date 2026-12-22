-- true: trang chạm trần số chương trình mỗi lượt trích hoặc bị cắt vì quá dài, danh sách chắc chắn chưa đủ
ALTER TABLE programs ADD COLUMN IF NOT EXISTS page_partial boolean NOT NULL DEFAULT false;
