class MockRanker:
    """Chấm theo số từ trùng: kết quả xác định, không tải model. Dùng cho dev, CI và file mẫu hợp đồng."""

    name = "mock-1"
    ready = True
