/** Ai đang thao tác (ghi vào nhật ký). req.user do middleware auth gắn, không lấy từ dữ liệu client gửi. */
function toActor(req) {
  return { id: req.user.id, email: req.user.email, ip: req.ip };
}

export { toActor };
