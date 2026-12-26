# ScholarsGo — Quy ước frontend

Phần frontend của quy ước dự án. Quy trình, checklist, quy ước chung và lệnh ở `CLAUDE.md` gốc repo; quy tắc bắt buộc R1–R11 ở `docs/frontendRules/frontendRules.md`. File này giữ nguyên số mục 5.x. Claude Code tự nạp file này khi đọc / sửa file trong `ScholarGo-ui/`.

## 5. Frontend

### 5.1 Cấu trúc

```
ScholarGo-ui/src/
  App.jsx, main.jsx    router (trang tải lười) · Provider Redux + React Query + Router
  pageLoaders.js       hàm tải từng trang + tải trước khi rảnh (thêm trang mới: thêm vào đây)
  pages/<trang>/       index.jsx (chỉ ghép component, không gọi API) + components/ hooks/ helpers/ constants/
  layouts/             userLayout: index.jsx để dùng, components/ là phần triển khai
  components/          ui/ (shadcn) · common/ · application/ · scholarship/ · scholarshipFilter/
  hooks/ services/     TanStack Query dùng chung · <nhóm>.service.js gọi API qua utils/apiClient
  store/slices/ utils/ Redux: auth, comparison, ui · cn, format, scholarship, application, security, palette, demo/
ScholarGo-ui/tests/        test hàm thuần (npm test), cây thư mục y như src: src/pages/x/helpers/getY.js ↔ tests/pages/x/helpers/getY.test.js
```

- **Không để file `.test.js` trong `src/`** (hook `test-location` chặn). Test import hàm cần kiểm bằng `~/…`, không `../`.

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
- **XSS:** không `dangerouslySetInnerHTML` (bắt buộc thì cài lại DOMPurify và lọc qua `sanitizeHtml()`; đã gỡ vì chưa trang nào cần); URL từ dữ liệu qua `safeUrl()`; link tab mới có `rel="noopener noreferrer"`.
- **Accessibility:** thẻ thật (`<button>`, `<a href>`, `<label>`); nút chỉ có icon có `aria-label`; icon trang trí `aria-hidden`; hover và focus nhìn thấy được.

### 5.6 Thiết kế (UI 2.0)

**Chỉ 5 màu gốc**, khai báo duy nhất trong `src/index.css` theo quy tắc 60·30·10 (nền trắng/xám sương, chữ mực `#1D1D1F`, đỏ `#CC2C2C` chỉ để bấm):

| Màu | Mã | Dùng cho |
|---|---|---|
| primary | `#CC2C2C` | nút chính (viên thuốc), 1 cụm nhấn tiêu đề, chấm hạn gấp ≤ 10 ngày, gạch chân tab chọn |
| neutral | `#1D1D1F` | tiêu đề, chữ chính, nút phụ, nhãn "Du học", viền, nền tối `#111114` |
| success | `#067647` | chấm hạn > 30 ngày, đạt điều kiện, thành công |
| warning | `#B54708` | chấm hạn 11–30 ngày, cảnh báo |
| danger | `#B42318` | lỗi form (kèm icon + chữ), xóa |

- Component **không viết mã màu** (`#…`, `text-blue-500`): dùng token `brand-600`, `brand-700`, `brand-50`, `heading`, `fg`, `fg-muted`, `line`, `canvas`, `canvas-dark`, `hover`, `urgent`/`soon`/`open`, `abroad`/`domestic`. Màu trong JS → `color()` ở `utils/palette.js` (màu trắng: `color('surface')`). Chưa làm chế độ tối.

**Bố cục và trang**

- **Bố cục người dùng (Khuôn B & C):** không dùng sidebar trái; dùng Header 2 tầng (hàng 1: logo | ô tìm kiếm viên thuốc | chuông + avatar; hàng 2: dải 8 tab ngang), nội dung `max-w-app` (1240px); dưới `md` (768px) dùng thanh 5 tab cố định đáy (`h-tabbar` 68px). **Admin (Khuôn D)** nằm ở `admin/fe`, giữ sidebar tối `240px` (`bg-canvas-dark`). **Thông báo** không có trang riêng: bấm chuông sổ danh sách (`notificationMenu`).
- **Tìm kiếm:** một thanh viên thuốc duy nhất trên header, kết quả ở trang chủ. Chi tiết học bổng `/scholarships/:slug` (tạo bằng `scholarshipPath()`).
- **Danh sách học bổng** dùng `ScholarshipGrid` + `ScholarshipCard`; nhãn "Du học" (viên mực đặc) và "Trong nước" (nền trắng viền mực) không dùng đỏ.
- **Nút quay lại** luôn dùng `BackLink`, nhãn ghi tên trang sẽ về ("Đơn ứng tuyển"), không ghi "Quay lại".
- Mỗi vùng chỉ 1 nút chính (đỏ đặc `rounded-pill`). Hạn nộp dùng `DeadlineBadge` / `getDeadlineInfo()` (ngưỡng 10 và 30 ngày, hiển thị chấm tròn + chữ trên nền trắng).
- Lưới `auto-fill` + `minmax(min(270px,100%),1fr)`; chữ không tràn (`min-w-0`, `truncate`). Lỗi lặp nhiều nơi → sửa ở component gốc.

**Kích thước và kiểu chữ**

| | Giá trị |
|---|---|
| Nút / ô nhập / vùng chạm | `44px` (`h-control`) · chip `32px` (`h-chip`) · tab đáy mobile `68px` (`h-tabbar`) |
| Bo góc | nút & chip `9999px` (`rounded-pill`) · thẻ `20px` (`rounded-tile`) · khối lớn `24–32px` (`rounded-panel`/`rounded-modal`) · ô nhập `12px` (`rounded-input`) |
| Khoảng cách | bội số 4 |
| Font | Be Vietnam Pro (400–800) · Playfair Display italic 600 (chỉ 1 cụm nhấn ở tiêu đề landing/đầu trang/auth) |
| Cỡ chữ | tiêu đề trang `28` · tiêu đề thẻ `17` · tiêu đề khối `15` · thân `14–15` · nhãn `12` |

- Không gradient, không icon trang trí màu đỏ, không emoji trang trí. Chuyển động 150–220ms, tôn trọng `prefers-reduced-motion`.
