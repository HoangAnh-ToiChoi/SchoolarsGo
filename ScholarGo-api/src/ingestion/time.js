// Thời gian dùng chung trong module kéo học bổng (nghỉ giữa các lượt gọi mạng).

/** Chờ thật; nơi gọi nhận `sleep` qua tham số để test thay bằng hàm không chờ. */
const defaultSleep = (ms) =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

export { defaultSleep };
