import { Component } from 'react';

import { Button } from '~/components/ui/button';
import { isChunkLoadError } from './helpers';

// Lưới chặn lỗi render quanh nội dung trang: sidebar vẫn dùng được. resetKey (pathname) đổi thì tự xóa lỗi.
// Class component vì React chỉ bắt lỗi render qua getDerivedStateFromError
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
    this.retry = this.retry.bind(this);
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidUpdate(prevProps) {
    if (this.state.error && prevProps.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  retry() {
    // Lỗi tải file trang sau khi deploy bản mới: React.lazy giữ kết quả hỏng nên phải tải lại cả trang
    if (isChunkLoadError(this.state.error)) window.location.reload();
    else this.setState({ error: null });
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center" role="alert">
        <h2 className="text-block-title text-heading">Trang gặp lỗi khi hiển thị</h2>
        <p className="mt-2 text-ui text-fg-muted">Thử tải lại phần này, hoặc chọn mục khác ở thanh bên.</p>
        <Button onClick={this.retry} className="mt-6">Thử lại</Button>
      </div>
    );
  }
}
