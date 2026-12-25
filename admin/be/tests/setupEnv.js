// Nạp trước mọi test (node --import): biến môi trường giả để không cần .env hay DB thật.
process.env.JWT_ACCESS_SECRET ||= 'test-access-secret-at-least-32-chars-long';
process.env.JWT_REFRESH_SECRET ||= 'test-refresh-secret-at-least-32-chars-long';
