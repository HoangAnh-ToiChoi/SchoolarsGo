# ScholarsGo — Quy ước frontend

Phần frontend của quy ước dự án. Quy trình, checklist, quy ước chung và lệnh ở `CLAUDE.md` gốc repo; quy tắc bắt buộc R1–R11 ở `docs/frontendRules/frontendRules.md`. File này giữ nguyên số mục 5.x. Claude Code tự nạp file này khi đọc / sửa file trong `frontend/`.

## 5. Frontend

### 5.1 Cấu trúc

```
frontend/src/
  App.jsx, main.jsx    router (trang tải lười) · Provider Redux + React Query + Router
  pageLoaders.js       hàm tải từng trang + tải trước khi rảnh (thêm trang mới: thêm vào đây)
  pages/<trang>/       index.jsx (chỉ ghép component, không gọi API) + components/ hooks/ helpers/ constants/
  layouts/             userLayout, adminLayout: index.jsx để dùng, components/ là phần triển khai
  components/          ui/ (shadcn) · common/ · admin/ (khung bảng trang quản trị) · application/ · scholarship/ · scholarshipFilter/ · legacy/ (code mới không dùng)
  hooks/ services/     TanStack Query dùng chung · <nhóm>.service.js gọi API qua utils/apiClient
  store/slices/ utils/ Redux: auth, comparison, ui · cn, format, scholarship, application, security, palette, demo/
```

- Mỗi trang / component / layout là **một thư mục có `index.jsx`**.
- Import bằng `~/`, không `../`. Thứ tự: thư viện ngoài → `~/layouts`, `~/components` → `~/hooks` → `~/utils`, `~/store`, `~/services`.
- Component `export default function Ten()`; riêng `components/ui/` giữ named export kiểu shadcn.

### 5.2 Tổ chức file phụ của trang / layout (bắt buộc)

Không để `helper.js`, `constants.js`, `useXxx.js`, `navConfig.js` lẻ cạnh `index.jsx`:

```
pages/deadlines/
  index.jsx  components/
  hooks/       index.js + useDeadlineEvents.js        mỗi hook một file
  helpers/     index.js + buildDeadlineEvents.js …    mỗi hàm thuần một file, tên file = tên hàm
  constants/   index.js + toneDot.js, legend.js …     mỗi nhóm hằng số một file, tên nói nội dung
```

- Tên file nói đúng việc (`getMonthDays.js`, `validateGPA.js`), một file một việc. Chỉ tạo thư mục khi có thứ để bỏ vào.
- `index.js` chỉ re-export; nơi dùng import qua thư mục (`~/pages/deadlines/helpers`), không import sâu từng file. Trong thư mục dùng `./tenFile`. `helpers/` được import `constants/` cùng trang, ngược lại không.
- **Mặc định mọi thứ ở lại trang.** Chỉ khi **≥ 2 trang** (hoặc 1 trang + 1 component chung) dùng mới chuyển:

  | Loại | Chuyển tới |
  |---|---|
  | Hàm | `src/utils/<chủĐề>.js` |
  | Hằng số | `src/utils/constants.js` |
  | Hook | `src/hooks/` |

  Không chuyển trước "phòng khi cần"; hai hàm trùng tên khác hành vi (vd. `formatFileSize` của `applicationDetail` và `profile`) không phải dùng chung, không copy sang trang khác.
- Thêm trang mới dùng khung này ngay từ đầu, không tạo `helper.js` "tạm".

### 5.3 Cách viết component

Đầy đủ ở `frontendRules.md`; viết đúng từ đầu, không đợi review.

- **Component chỉ hiển thị.** Không ternary lồng, không dựng dữ liệu trong JSX: tính toán → hàm thuần ở `helpers/` (có test); gọi API / điều hướng / toast → hook ở `hooks/`. Không `try/catch` rỗng trong component, lỗi API xử lý ở `onSuccess` / `onError` của hook.
- **Một quy tắc = một nơi:** màu theo mức gấp `TONE_CLASS` (`utils/palette.js`), chữ hạn nộp `getDeadlineLabel` (`utils/scholarship.js`), đường dẫn `ROUTES` (`utils/routes.js`). Sắp chép logic hay bản đồ màu sang file thứ hai → dừng, gom lại.
- **Không giá trị cứng:** không `[Npx]`, không mã màu trong `className`; nhãn dùng ≥ 2 nơi, route, số ma thuật → `constants/`; cỡ mới thì thêm token `tailwind.config.js`. Không lề âm bù padding layout (dùng `PageBand`). "Hôm nay" tính một lần rồi truyền xuống.
- Sửa lỗi có thể lặp ở trang khác → ghi vào "Nhật ký quy tắc" trước khi báo xong.

### 5.4 Dữ liệu đặt ở đâu

| Dữ liệu | Đặt ở |
|---|---|
| Từ server | TanStack Query trong `hooks/` gọi `services/`, không gọi axios trong component |
| Toàn cục (giao diện, phiên đăng nhập) | Redux, đọc bằng selector `selectXxx`. **Không lưu token** |
| Từ khóa + bộ lọc | URL trang chủ qua `useScholarshipFilters()` |
| Cục bộ | `useState` |

### 5.5 Hiệu năng, bảo mật, truy cập

- **Chuyển trang không nháy:** `Suspense` quanh `<Outlet />` trong layout, React Router 7 chuyển trang trong `startTransition` (mặc định). Tải quá 5 giây → `SlowLoading`. `Reveal` chỉ chạy khi có dữ liệu, tôn trọng `prefers-reduced-motion`.
- **XSS:** không `dangerouslySetInnerHTML` (bắt buộc thì qua `sanitizeHtml()`); URL từ dữ liệu qua `safeUrl()`; link tab mới có `rel="noopener noreferrer"`.
- **Accessibility:** thẻ thật (`<button>`, `<a href>`, `<label>`); nút chỉ có icon có `aria-label`; icon trang trí `aria-hidden`; hover và focus nhìn thấy được.

### 5.6 Thiết kế

**Chỉ 5 màu**, khai báo duy nhất trong `src/index.css`:

| Màu | Mã | Dùng cho |
|---|---|---|
| primary | `#4F46E5` | nút chính, liên kết, "Du học" |
| neutral | `#3F3F46` | chữ, viền, "Trong nước" |
| success | `#067647` | hạn > 30 ngày |
| warning | `#B54708` | hạn 11–30 ngày |
| danger | `#B42318` | hạn ≤ 10 ngày, lỗi, xóa |

- Component **không viết mã màu** (`#…`, `text-blue-500`): dùng token `brand-600`, `heading`, `fg`, `fg-muted`, `line`, `canvas`, `hover`, `urgent`/`soon`/`open`, `abroad`/`domestic`. Màu trong JS → `color()` ở `utils/palette.js`. Chưa làm chế độ tối.

**Bố cục và trang**

- **Bố cục:** header 64px (logo | tìm kiếm giữa | chuông + tài khoản), sidebar 256px `sticky`, lề nội dung `p-4 sm:p-6 lg:p-8`; dưới `lg` sidebar thành menu trượt (`Sheet`). **Thông báo** không có trang riêng: bấm chuông sổ danh sách (`notificationMenu`).
- **Tìm kiếm:** một thanh duy nhất trên header, kết quả ở trang chủ. Chi tiết học bổng `/scholarships/:slug` (tạo bằng `scholarshipPath()`).
- **Danh sách học bổng** dùng `ScholarshipGrid` + `ScholarshipCard`; danh sách đơn dạng dòng (học bổng | giấy tờ | trạng thái).
- **Trang chi tiết** gói trong 1280×800: đầu trang (tên, nhãn, hành động bên phải) + cột chính | cột phụ `sticky`.
- **Nút quay lại** luôn dùng `BackLink`, nhãn ghi tên trang sẽ về ("Đơn ứng tuyển"), không ghi "Quay lại".
- Mỗi vùng chỉ 1 nút chính (nền tím). Nhãn luôn mang nghĩa; hạn nộp dùng `getDeadlineInfo()` (ngưỡng 10 và 30 ngày).
- Lưới `auto-fill` + `minmax(min(Npx,100%),1fr)`; chữ không tràn (`min-w-0`, `truncate`). Lỗi lặp nhiều nơi → sửa ở component gốc.

**Kích thước và kiểu chữ**

| | Giá trị |
|---|---|
| Điều khiển / mục sidebar | 40px / 38px |
| Bo góc | thẻ 14px · ô con 10px · nút 8px |
| Khoảng cách | bội số 4 |
| Font | Be Vietnam Pro |
| Cỡ chữ | tiêu đề trang 24 · tiêu đề thẻ 17 · tiêu đề khối 15 · thân 13–14 · nhãn 11.5–12 |

- Icon Heroicons solid. Chuyển động 150–220ms. Không gradient, không emoji trang trí.
