# Quy tắc code Frontend — BẮT BUỘC

File này là **luật**, không phải gợi ý. PR vào `dev` vi phạm thì bị trả lại. Đọc cùng `CLAUDE.md` (cấu trúc, màu, kích thước); file này lo phần **cách viết component** và là nơi ghi lại **mọi lỗi đã sửa thành quy tắc**.

> Danh sách vi phạm hiện có của nhánh FE và việc cần sửa: xem [`frontend/reviewTasks.md`](../../frontend/reviewTasks.md). File này chỉ chứa luật, không chứa danh sách lỗi.

---

## ⚠️ QUY TẮC VÀNG: sửa lỗi xong phải thành quy tắc

> **Mỗi lỗi hoặc điểm yếu mà bạn sửa trong code FE đều phải được ghi vào file này trước khi mở PR.**
> PR sửa kiểu lỗi đã nêu mà không cập nhật mục [Nhật ký quy tắc](#nhật-ký-quy-tắc) → **không được merge**.

Làm thế nào (3 bước, dưới 5 phút):

1. Sửa lỗi trong code.
2. Hỏi: "lỗi này có thể gặp ở trang khác không?" Nếu có → viết một dòng vào **Nhật ký quy tắc** (lỗi gì · quy tắc mới · đã sửa ở đâu).
3. Quy tắc đủ tổng quát (áp dụng ≥ 2 trang) → thêm vào bảng **Bộ quy tắc** ngay bên dưới, kèm ví dụ sai/đúng nếu cần.

Mục đích: lỗi đã gặp một lần thì không bao giờ gặp lại, và người sau không phải đoán.

---

## Bộ quy tắc (R1–R11)

| # | Quy tắc | Kiểm tra nhanh |
|---|---|---|
| **R1** | **Component chỉ trả lời "hiển thị cái gì".** Việc "tính ra cái gì" là của hàm thuần ở `helpers/` hoặc hook ở `hooks/`. | JSX có ternary lồng? Thân component có > 1 tầng `if/? :` để dựng dữ liệu? → tách |
| **R2** | **Một quy tắc nghiệp vụ = một nơi duy nhất.** Cấm chép nhánh logic, bản đồ màu, nhãn trạng thái sang chỗ khác. Lặp ở ≥ 2 chỗ → gom ngay. | Tìm `daysLeft === null`, `TONE_`, `STATUS_LABEL`… xuất hiện ở nhiều file? |
| **R3** | **Không giá trị cứng rải rác.** Nhãn dùng ≥ 2 nơi, route, bản đồ đổi tên (`international → 'abroad'`), số ma thuật (`SIMILAR_LIMIT`) → `constants/`. Chuỗi chỉ dùng một lần trong JSX thì được viết thẳng. | `grep` thấy cùng một chuỗi ≥ 2 nơi? |
| **R4** | **Không `[Npx]` và không mã màu trong `className` / JS.** Chỉ dùng token Tailwind trong `tailwind.config.js` + `src/index.css`. Cần cỡ mới → thêm token rồi dùng tên. | `grep -rnE "\[[0-9.]+px\]" pages layouts components` (trừ `components/ui/`, `legacy/`) phải ra **0** |
| **R5** | **Component không biết padding của layout cha.** Cấm lề âm bù layout (`-mx-4 -mt-4 sm:-mx-6…`). Dùng component do layout sở hữu (`PageBand`). | `grep -rnE -- "-m[xt]-[0-9]" pages` |
| **R6** | **Điều hướng qua `ROUTES`.** Cấm `navigate('/applications')`, `to="/"` gõ tay. | `grep -rnE "navigate\('\|to=\"/" pages layouts` |
| **R7** | **Không `try/catch` rỗng trong component.** Lỗi gọi API xử lý trong hook (`onSuccess` / `onError`); component chỉ gọi `mutate`. | `catch {}` hoặc `catch { // comment }` trong `.jsx` |
| **R8** | **"Bây giờ là lúc nào" tính một lần** (ở trang hoặc hook) rồi truyền xuống, không để mỗi component tự `new Date()`. | Nhiều component cùng gọi `getDeadlineInfo(...)` cho cùng một học bổng |
| **R9** | **Hàm thuần bắt buộc có test** (`helpers/`). Hàm không cần render thì test không được cần render. | Có file test cho mỗi hàm mới |
| **R10** | **Trang mới dùng đúng khung** `index.jsx + components/ hooks/ helpers/ constants/` (mỗi thư mục có `index.js`, tên file = tên chức năng). Không tạo `helper.js` "tạm". | Xem `CLAUDE.md` → "Tách file phụ của trang" |
| **R11** | **Chỉ chuyển ra thư mục chung khi dùng chung.** Hook / hàm / hằng số **một trang dùng** → ở lại `pages/<trang>/hooks/ helpers/ constants/`. Chỉ khi **≥ 2 trang** dùng mới chuyển sang `src/hooks/` (hook) hoặc `src/utils/` (hàm, hằng số). Không chuyển trước "phòng khi cần"; hai hàm trùng tên nhưng khác hành vi thì không phải dùng chung. | Mỗi thứ nằm trong `utils/` / `hooks/` gốc có ≥ 2 nơi import? Thứ nào chỉ 1 trang dùng mà nằm ngoài trang? |

### Nơi đặt chuẩn (chưa có thì tạo ở lần sửa đầu tiên, không tạo chỗ khác)

| Cần | Đặt ở |
|---|---|
| Màu theo mức gấp (`urgent/soon/open/neutral` → class chữ, nền, chấm) | `src/utils/palette.js` → `TONE_CLASS` |
| Chữ + ghi chú của hạn nộp (chưa công bố / hôm nay / còn N ngày) | `src/utils/scholarship.js` → `getDeadlineLabel(deadline)` trả `{ tone, short, note }` |
| Đường dẫn trang | `src/utils/routes.js` → `ROUTES` |
| Dải đầu trang tự bù padding layout | `src/components/common/pageBand/index.jsx` |
| Liên kết mở tab mới (có `rel` + chữ `sr-only`) | `src/components/common/externalLink/index.jsx` |
| Bảng trang quản trị (lỗi, tiêu đề cột, dòng chờ, dòng rỗng, phân trang) + tiêu đề trang | `src/components/admin/adminTable`, `src/components/admin/adminPageTitle` |
| Mutation admin (làm mới danh sách + toast) | `src/hooks/useAdmin.js` → `useAdminMutation` |
| Bóc vỏ response trong hook server-state (payload, hoặc `{ items, meta }` khi có `meta`) | `src/utils/apiPayload.js` → `toPayload` / `toPage` |

### Ví dụ R1 + R2 (sai → đúng)

```jsx
// ❌ Sai: logic nằm trong component, chép ở nhiều nơi
const value = daysLeft === null ? 'Chưa công bố'
            : daysLeft === 0 ? 'Hết hạn hôm nay'
            : `còn ${daysLeft} ngày`;
```

```js
// ✅ Đúng: một hàm thuần, mọi nơi cùng gọi
export function getDeadlineLabel(deadline) {
  const { daysLeft, tone } = getDeadlineInfo(deadline);
  if (daysLeft === null) return { tone, short: 'Chưa công bố', note: 'Theo dõi bài đăng gốc' };
  if (daysLeft === 0)    return { tone, short: 'Hết hạn hôm nay', note: formatDate(deadline) };
  return { tone, short: `còn ${daysLeft} ngày`, note: formatDate(deadline) };
}
// component: const { short, note, tone } = getDeadlineLabel(deadline);
```

### Ví dụ R4 + R5 (sai → đúng)

```jsx
// ❌ px lẻ + lề âm biết padding của layout
<section className="-mx-4 -mt-4 sm:-mx-6 sm:-mt-6 lg:-mx-8 lg:-mt-8 pb-[26px] pt-[22px]">
// ✅ token + component do layout sở hữu
<PageBand>
```

---

## Dành cho AI agent (Antigravity, Claude…)

1. **Đọc trước khi sửa:** `CLAUDE.md` và file này. Chưa đọc thì không bắt đầu.
2. **Mỗi lần một việc.** Không gộp nhiều quy tắc vào một lượt sửa; không "tiện tay" sửa thứ không nằm trong yêu cầu.
3. **Giữ nguyên hành vi và giao diện.** Đây là refactor: không đổi chữ hiển thị, màu, bố cục, API.
4. **Tự kiểm chứng bằng lệnh**, không tự tin suông: chạy cột "Kiểm tra nhanh" của quy tắc liên quan, `npm run lint`, `npm run build`. Chỉ báo xong khi kết quả đúng; ghi rõ nếu một bước không chạy được.
5. **Không bịa đường dẫn hay hàm.** Dùng `grep` kiểm tra trước khi import; chỗ đặt hàm mới theo bảng "Nơi đặt chuẩn".
6. **Cập nhật Nhật ký quy tắc** (QUY TẮC VÀNG) trước khi báo xong.

---

## Checklist trước khi mở PR FE

```
□ R1  Không ternary lồng / logic dựng dữ liệu trong JSX
□ R2  Không chép nhánh logic, bản đồ màu, nhãn sang chỗ khác
□ R3  Nhãn dùng ≥ 2 nơi, route, số ma thuật nằm trong constants/
□ R4  grep "[Npx]" và mã màu: 0 kết quả trong file vừa sửa
□ R5  Không margin âm bù layout
□ R6  Không navigate('/…') / to="/…" gõ tay
□ R7  Không try/catch rỗng trong component
□ R8  "Hôm nay" tính một lần rồi truyền xuống
□ R9  Hàm mới ở helpers/ có test
□ R10 Đúng khung index.jsx + components/ hooks/ helpers/ constants/
□ R11 Chỉ chuyển ra utils/ hooks/ gốc khi ≥ 2 trang dùng
□ npm run lint = 0 lỗi · npm run build qua
□ Đã ghi lỗi vừa sửa vào "Nhật ký quy tắc" (QUY TẮC VÀNG)
```

---

## Nhật ký quy tắc

Thêm dòng mới **lên đầu bảng**. Cột "Đã sửa ở" ghi trang/file để người khác biết trang nào đã sạch.

| Ngày | Lỗi / điểm yếu đã gặp | Quy tắc rút ra | Đã sửa ở |
|---|---|---|---|
| 2026-12-22 | `ProfilePage` nhúng chung trong `DashboardPage` (`?tab=profile`) khiến mobile không có menu tổng riêng cho các trang ngoài `MobileTabBar`; `ChatPage` hiển thị sidebar đa phiên giả dù `GET /chat/history` chỉ trả 1 luồng; nhiều trang Của tôi (`dashboard`, `saved`, `applications`, `applicationDetail`, `deadlines`, `profile`) thiếu nhánh chờ mạng `fetchStatus === 'paused'` | Tách `/profile` thành route độc lập (giữ redirect từ `/dashboard?tab=profile` và bảo toàn `#scholarshipAlerts`) dùng hàm thuần `resolveProfileSection` để desktop mở 2 cột còn mobile `< md` mở menu tổng; trang `chat` bám đúng 1 luồng lịch sử thật của BE (không vẽ sidebar giả); toàn bộ 7 trang Của tôi phải có đủ 5 trạng thái gồm `offline` (`fetchStatus === 'paused'`) | `utils/routes.js`, `App.jsx`, `pageLoaders.js`, `layouts/userLayout/helpers/isNavTabActive.js`, `pages/{dashboard,saved,applications,applicationDetail,deadlines,profile,chat}` |
| 2026-12-22 | `AuthField` và `DetailHeader` gộp `text-ui`/`text-block-title` cùng `text-heading` trong `cn()` khiến `tailwind-merge` xóa cỡ chữ; `scholarshipDetail` và `compare` rơi sang trạng thái rỗng/404 khi `fetchStatus === 'paused'` lúc mất mạng | Luôn tách class cỡ chữ tùy biến (`text-ui`, `text-block-title`…) ra template string ngoài `cn()` khi đi cùng màu `text-*`; mọi trang đọc dữ liệu đơn lẻ hoặc nhiều query song song (`scholarshipDetail`, `compare`) đều phải kiểm `fetchStatus === 'paused'` trước khi kết luận rỗng hoặc không tìm thấy | `layouts/authLayout/components/authField`, `pages/scholarshipDetail` (`index`, `detailHeader`), `pages/compare` |
| 2026-12-21 | Bảng so sánh nhiều cột dễ phát sinh `min-w-[600px]` (R4) hoặc tràn ngang ở `360px`; `TabsTrigger` dùng `cn()` có thể bị `tailwind-merge` xóa `text-ui` khi đi cùng màu chữ; lỗi form ở trang Auth chỉ đổi màu chữ/viền chưa có icon kèm theo | Chiều rộng tối thiểu bảng ngang khai báo bằng token (`min-w-compare` trong `tailwind.config.js`) và đặt trong khung `overflow-x-auto`; trong `TabsTrigger` không gộp `text-ui` cùng màu `text-*` (dùng sẵn `text-sm`); mọi ô nhập lỗi và thông báo Auth (`AuthField`, `LoginNotice`) luôn kèm icon + chữ `role="alert"` + `aria-describedby` | `layouts/authLayout`, `pages/{login,register,forgotPassword,resetPassword,verifyEmail,compare,scholarshipDetail}` |
| 2026-12-21 | Đổi padding `<main>` ở `UserLayout` làm `PageBand` (`lg:-mx-8`) có nguy cơ tràn ngang ở `1024px`; header 2 hàng trên mobile làm `FilterPanel` neo cứng `top-filter` che mất ô tìm kiếm; truyền `text-ui`/`text-label` cùng màu `text-*` vào `DropdownMenuItem` bị `tailwind-merge` xóa cỡ chữ | Mọi thay đổi padding `<main>` trong `UserLayout` phải đồng bộ ngay với `PageBand`; thanh tìm kiếm trên header responsive chỉ mount 1 instance (đổi vị trí bằng Grid `order`/`col-span`) và neo `FilterPanel` bằng `absolute top-full` theo `<form>`; không truyền `text-ui`/`text-label` cùng `text-*` vào `DropdownMenuItem` (dùng sẵn `text-sm` mặc định hoặc `text-xs`) | `layouts/userLayout` (`index`, `userHeader`, `mobileTabBar`, `notificationMenu`, `userMenu`, `userAvatar`), `components/scholarshipFilter` (`searchInput`, `filterPanel`), `components/common/pageBand` |
| 2026-12-20 | `utils/format.js` tồn đọng 6 hàm chết (gồm `getStatusColor` chứa class màu Tailwind mặc định); một số file dùng 1 nơi (`realtimeTicket.js`, `useNotifications`, `useUserChannel`, `useNews`, `useGoogleButton`) bị đặt ở `src/utils/` và `src/hooks/` trái R11; `main.jsx` và `admin/dashboard` viết cứng `#FFFFFF`; 8 trang legacy dùng `const X = () =>` + `export default X`; `AGENTS.md` còn chỉ dẫn tạo `helper.js` lẻ và đặt mọi hook vào `src/hooks/` | Giữ `src/utils/` và `src/hooks/` chỉ cho module dùng ở ≥ 2 nơi (trừ `utils/demo/` và hạ tầng gốc `utils/sentry.js`), được gác tự động bằng luật `[shared-single-use]` trong `.claude/hooks/lib/changeCheck.mjs`; màu trắng trong JS lấy qua `color('surface')` (`utils/palette.js`), không viết `#FFFFFF`; mọi trang dùng `export default function`; đồng bộ `AGENTS.md` với `frontend/CLAUDE.md` và `frontendRules.md` | `utils/{format,palette}.js`, `layouts/userLayout/{helpers/nextTicketRefetchMs,hooks}`, `pages/news/hooks`, `components/common/googleSignInButton/hooks`, `main.jsx`, 8 trang legacy (`admin/dashboard`, `compare`, `forgotPassword`, `login`, `news`, `notFound`, `register`, `resetPassword`), `.claude/hooks/`, `AGENTS.md` |
| 2026-12-16 | `StatusStepper` gộp `text-label`/`text-label-sm` cùng class màu `text-*` trong `cn()` khiến `tailwind-merge` xóa cỡ chữ về 16px; các nút điều hướng và ô ngày trong `MonthCalendar` thiếu vòng `focus-visible`; `playwright.config.js` mặc định đa luồng ở local và `responsive.spec.js` dùng `waitForTimeout(250)` | Tách class cỡ chữ tùy biến (`text-label`, `text-label-sm`…) ra khỏi `cn()` khi đi kèm class màu `text-*`; mọi nút điều hướng/ô lịch bắt buộc có `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40`; E2E tránh hard-sleep (chờ `document.fonts.ready` + `requestAnimationFrame`) và đặt mặc định 1 worker ở local | `pages/applicationDetail/components/statusStepper`, `pages/deadlines/components/monthCalendar`, `frontend/playwright.config.js`, `frontend/e2e/{coreFlow,responsive}.spec.js` |
| 2026-12-15 | `legacy/Input` không tự sinh `id` khi thiếu prop `id`/`name` làm `<label htmlFor>` trên `/login` bị đứt liên kết (bị Playwright `getByLabel` phát hiện); `vite.config.js` chỉ có `server.proxy` chưa có `preview.proxy` cho `/api`; tiêu đề `MonthCalendar` và bước trong `StatusStepper` chưa có `flex-wrap`/`min-w-0`/`break-words` phòng hờ ở `360px` | Mọi ô nhập có nhãn (kể cả legacy) phải có fallback `useId()` cho `id` để `<label htmlFor>` luôn liên kết đúng; cấu hình `preview.proxy` song song `server.proxy` khi chạy `vite preview` có CSP `connect-src 'self'`; thanh bước/lịch đa cột ở màn `360px` phải có `min-w-0`, `break-words`, `flex-wrap` và được kiểm tự động 4 kích thước (`360/768/1024/1280px`) trong `e2e/responsive.spec.js` | `components/legacy/Input.jsx`, `frontend/vite.config.js`, `pages/applicationDetail/components/statusStepper`, `pages/deadlines/components/monthCalendar`, `frontend/e2e/{coreFlow,responsive}.spec.js` |
| 2026-12-13 | `AlertList` và `NotificationMenu` rơi về trạng thái rỗng khi query `paused` lúc offline; `NotificationMenu` mời đăng nhập lúc đang khôi phục phiên (`selectAuthLoading`) và gọi `PATCH /read` lại cho thông báo đã đọc; đặt `<ul>` trong `<span>` khi hiển thị `match_reasons` | Mọi danh sách và menu cần đăng nhập phân loại trạng thái bằng hàm thuần gồm đủ `isAuthLoading` và `fetchStatus === 'paused'`; không gọi `markRead` lại khi mục đã có `read_at`; danh sách `match_reasons` render bằng text thuần (không `dangerouslySetInnerHTML`) trong thẻ khối `<div>`, không lồng `<ul>` trong `<span>` | `pages/profile` (`alertSection`, `alertList`, `notificationPreferences`, `getAlertListState`), `layouts/userLayout` (`notificationMenu`, `notificationItem`, `getNotificationMenuState`, `getNotificationView`), `hooks/useNotifications.js` |
| 2026-12-11 | `safeUrl()` truyền base `window.location.origin` nên cho lọt `//evil.com` và chuỗi rác; `ExternalLink`, `documentSection` (`window.open`, `link.href`), và `compare` (kiểm chuỗi thô trước `safeUrl`) hở hoặc hiện nút hỏng với URL độc; `scholarshipPath`, `ROUTES.scholarshipDetail` và `scholarship.service.js` ghép thẳng `:slug`/`:id` chưa mã hóa | `safeUrl()` (`utils/security.js`) chỉ parse URL tuyệt đối (không truyền base `window.location.origin`) để chỉ nhận `http:`, `https:`, `mailto:`; mọi nơi mở/tạo link từ dữ liệu ngoài (kể cả `ExternalLink`, `window.open`, `.href`, kiểm điều kiện hiển thị nút) phải dùng và kiểm kết quả của `safeUrl()`; mọi tham số động `:slug`/`:id` ghép vào route hoặc URL API đi qua `encodeURIComponent()`, có `utils/xssGuard.test.js` kiểm tự động | `utils/security.js`, `components/common/externalLink`, `pages/profile/components/documentSection`, `pages/compare`, `utils/routes.js`, `utils/scholarship.js`, `services/scholarship.service.js`, `utils/{security,xssGuard,scholarship}.test.js` |
| 2026-12-07 | Trang Gợi ý xếp `fetchStatus === 'paused'` (hoặc query tắt) vào `'empty'` báo "không có học bổng"; lỗi mutation trong `<dialog>` gốc chỉ gọi `toast.error` nên bị top-layer backdrop che khuất; rời trang giữa lúc upload CV không hủy request và cho phép đóng dialog khi đang lưu | Hàm phân loại trạng thái query luôn xét `fetchStatus === 'paused'` thành trạng thái chờ mạng riêng, không rơi xuống `'empty'`; mutation gọi từ bên trong `<dialog>` gốc (`showModal()`) phải bắt `onError` để hiện lỗi `role="alert"` ngay trong dialog (không chỉ dựa vào `toast` ngoài top-layer); hook upload/tải dữ liệu phải dọn dẹp `abort()` khi unmount và truyền `dismissible={!isSaving}` (kể cả nút đóng `X`) trong lúc đang lưu | `pages/recommend` (`classifyRecommendState`, `recommendStatusCard`), `pages/profile` (`useCvAutofill`, `cvAutofillDialog`), `components/ui/dialog.jsx` |
| 2026-12-04 | `apiClient` đặt mặc định `Content-Type: application/json` nên gửi `FormData` không tự gắn boundary trừ khi tự ghi đè; hủy request bằng `AbortController` có `error.response` rỗng nên bị đổi thành lỗi mất mạng | Interceptor request trong `apiClient.js` xóa `Content-Type` khi `config.data instanceof FormData` để trình duyệt tự đặt `multipart/form-data; boundary=…` (service không tự đặt `Content-Type`); interceptor lỗi kiểm `axios.isCancel(error)` trước kiểm tra `!response` | `utils/apiClient.js`, `services/profile.service.js`, `pages/profile/hooks/useCvAutofill.js` |
| 2026-12-03 | Khối "Bạn có đủ điều kiện?" mời đăng nhập trong lúc đang khôi phục phiên; mất mạng (query `paused`) thì thẻ trống; tải lâu không báo; khung chờ không có chữ cho trình đọc màn hình. `FormField` admin có `<label>` không gắn với ô. Quốc tịch chỉ 27 nước gõ tay, khối điều kiện hiện mã "VN, LA". Xóa ô GPA / chọn lại "Chọn bậc học" gửi chuỗi rỗng | Khối dữ liệu cần đăng nhập đọc cả `selectAuthLoading` (chưa xong thì chờ, không coi là khách); trạng thái hiển thị tính bằng hàm thuần gồm cả `fetchStatus === 'paused'`, khung chờ có `role="status"` + chữ `sr-only`, quá 5 giây có `SlowLoading`. Nhãn form luôn gắn với ô (`htmlFor` / `id` qua `useId`; không bọc `<select>` trong `<label>` vì tên ô dính chữ các lựa chọn). Danh sách nước dựng từ mã ISO + `Intl.DisplayNames('vi')` (`utils/nationality.js`), không gõ tay tên; dữ liệu lưu mã, chỉ đổi sang tên khi hiển thị; giá trị đã lưu ngoài danh sách vẫn phải hiện trên `<select>`. Mọi ô có thể xóa nằm trong danh sách gửi `null` của trang | `pages/scholarshipDetail` (`useEligibility`, `getEligibilityView`, `eligibilityPanel`, `buildEligibilityRows`), `pages/admin/scholarships/components/formField`, `pages/profile`, `utils/nationality.js` |
| 2026-12-03 | % hồ sơ hoàn thiện bỏ quốc tịch, năm sinh dù hai ô này đã có thật và dùng để xét điều kiện | Trường có ô nhập và được tính năng dùng thì đưa vào `PROFILE_COMPLETION_FIELDS` (`utils/profileCompletion.js`), sửa ở đó là mọi trang đổi theo; ngưỡng chặn gợi ý của backend là luật riêng | `utils/profileCompletion.js` |
| 2026-12-02 | Nhãn trạng thái ghép `cn('… text-label …', 'bg-open-bg text-open-fg')` mất cỡ chữ: tailwind-merge coi `text-label` (cỡ chữ tự đặt trong `tailwind.config.js`) và `text-open-fg` (màu) là cùng nhóm `text-*` nên giữ class sau | Không gộp bằng `cn()` một class cỡ chữ tự đặt (`text-label`, `text-ui`, `text-stat`…) với class màu `text-*` của token; ghép bằng template string hoặc đặt cỡ chữ ở thẻ cha. Kiểm bằng `twMerge(...)` khi nghi ngờ | `pages/scholarshipDetail/components/eligibilityList` |
| 2026-12-02 | Link đăng nhập kèm `?redirect=` ghép tay ở từng nơi; ô hồ sơ xóa giá trị gửi chuỗi rỗng nên server trả 400 | Đường dẫn đăng nhập quay lại trang hiện tại dựng bằng `buildLoginPath(pathname, search, hash)` (`utils/session.js`), truyền đủ cả `hash`; ô có thể xóa của form gửi `null` (không gửi `''`) qua hàm dựng payload ở `helpers/` của trang | `utils/session.js`, `components/common/ProtectedRoute.jsx`, `pages/scholarshipDetail/hooks/useEligibility.js`, `pages/profile/helpers/toProfilePayload.js`, `pages/admin/scholarships/helpers/toScholarshipPayload.js` |
| 2026-12-02 | Bản demo xét điều kiện bằng kết quả viết tay nên lệch dữ liệu cùng trang: "Hồ sơ: sinh năm 2000" khi hồ sơ demo không có năm sinh; "Học bổng không ghi yêu cầu" GPA ngay cạnh "GPA tối thiểu 3.5/4.0"; bản mặc định ghi "Mọi bậc học", IELTS 6.0 cho học bổng bậc Đại học không yêu cầu IELTS | Dữ liệu demo suy ra được từ dữ liệu demo khác thì **tính bằng hàm thuần** (cùng luật, cùng chữ với backend) và có test đối chiếu dữ liệu nguồn; không viết tay kết quả song song | `utils/demo/evaluateDemoEligibility.js`, `demoAdapter`, `demoData` |
| 2026-12-02 | "% hồ sơ hoàn thiện" tính ba kiểu ở ba nơi (trang chủ 5 trường, dashboard 6 trường, trang hồ sơ 7 trường + tài liệu) nên cùng tài khoản hiện 80% / 67% / 63% | Một luật dùng ở nhiều trang nằm một chỗ trong `utils/`; trường chưa có ô nhập không đưa vào % (quốc tịch, năm sinh được đưa vào từ 2026-12-03, xem dòng trên) | `utils/profileCompletion.js`, `profileProgressCard`, `buildDashboardData`, `profileForm` |
| 2026-12-02 | Hook server-state trả lẫn lộn nguyên body `{ success, data, meta }` và payload; dashboard đưa cả vỏ response vào `getProfileCompletion` nên luôn 0%, tính trên trường hồ sơ API không trả, và lấy tổng đơn bằng độ dài trang 20; sửa hồ sơ / tài liệu / học bổng không làm mới gợi ý; bản demo chỉ lọc 4/9 bộ lọc | Hook `useQuery` bóc vỏ bằng `toPayload` / `toPage` (`utils/apiPayload.js`): không có `meta` → payload, có `meta` → `{ items, meta }`; `setQueryData` / cập nhật lạc quan giữ đúng dạng đó; component không đọc `data.data`. Tổng số lấy `meta.total`. Mutation đổi dữ liệu mà gợi ý dựa vào thì làm mới `RECOMMEND_KEY`. Bộ lọc demo đi qua `filterDemoScholarships` cùng luật backend | `hooks/*`, `pages/dashboard` (`buildDashboardData`), các trang dùng hook, `utils/demo` |
| 2026-12-02 | URL quay lại sau đăng nhập bỏ mất `#neo`; cuộn tới neo chạy trước khi khối phía trên tải xong nên lệch chỗ | Dựng URL đăng nhập giữ cả `pathname + search + hash`; cuộn lại tới neo một lần khi dữ liệu phía trên đã tải xong | `utils/session.js`, `apiClient`, `ProtectedRoute`, `useScrollToAnchor` |
| 2026-12-02 | Tab của dashboard nằm trong `useState` nên nơi khác không dẫn thẳng tới tab Hồ sơ được; link có `#neo` không tự cuộn | Tab cần được dẫn tới từ nơi khác thì đặt trên URL (`?tab=`); mục có neo dùng `scroll-mt-sticky` và cuộn theo `location.key`, đường dẫn để trong `ROUTES` | `pages/dashboard`, `pages/profile`, `utils/routes.js` |
| 2026-12-02 | Bản demo tự đăng xuất ngay khi mở: adapter không trả lời `/auth/me` lúc khôi phục phiên | API gọi lúc mở app phải có trong `utils/demo/demoAdapter.js`; thêm API mới thì kiểm luôn bằng `build:pages` | `utils/demo/demoAdapter.js` |
| 2026-11-28 | Form sửa học bổng của admin lấy giá trị từ dòng danh sách (thiếu cột nên ô trống) và gửi lại cả form; ô "Mô tả" gửi trường server không có; số tiền / hạn nộp sai kiểu nên bị 400 | Form sửa tải bản đầy đủ trước khi hiện, chỉ gửi trường đã đổi, xóa số / ngày gửi `null`; tên trường trùng cột server. Sửa / xóa thì làm mới cả cache trang chi tiết, đã lưu, đơn | `pages/admin/scholarships`, `hooks/useAdmin.js` |
| 2026-11-28 | Trang chat bỏ qua lỗi tải lịch sử bằng `.catch(() => {})` ngay trong component; hai trang admin chép y nguyên dòng chờ tải, chân phân trang, class tiêu đề cột, khối lỗi; 6 hook mutation admin chép cùng khung làm mới + toast; dashboard dùng màu Tailwind mặc định (`border-l-red-500`, `border-l-amber-500`) và ternary lồng chọn màu icon | Gọi API và xử lý lỗi (kể cả lỗi cố ý bỏ qua) nằm trong hook của trang, ghi lý do bằng comment và đặt trạng thái dự phòng rõ ràng, không `catch` rỗng. Bảng quản trị dùng `components/admin/adminTable` + `adminPageTitle`; mutation admin mới viết qua `useAdminMutation`. Màu theo mức gấp dùng token `danger` / `warning` qua bản đồ trong `constants/`, chọn mức bằng hàm thuần ở `helpers/` | `pages/{chat, dashboard, admin/users, admin/scholarships}`, `components/admin`, `hooks/useAdmin.js` |
| 2026-11-27 | `ErrorBoundary` chỉ `console.error` (không tới Sentry); nút "Về trang chủ" dùng `window.location.href = '/'` nên bản GitHub Pages (`/SchoolarsGo/`) ra 404; lỗi một lần là kẹt màn hình lỗi kể cả khi chuyển trang; layout admin không có lưới chặn | Điều hướng trong app dùng `<Link>` / `navigate()` (giữ `basename`); chỉ chỗ bắt buộc tải lại trang mới dùng `window.location`, và phải ghép `import.meta.env.BASE_URL`. Mỗi layout bọc `<Outlet />` bằng `components/common/errorBoundary` với `resetKey={pathname}`; không reset trong `onClick` của link rời trang (render lại trang hỏng, Sentry nhận trùng); lỗi tải chunk trang (`isChunkLoadError`) thì "Thử lại" tải lại cả trang vì `React.lazy` giữ kết quả reject; message lỗi gửi Sentry đi qua `scrubText` (`utils/sentry.js`) để che email, số điện thoại | `components/common/errorBoundary`, `layouts/userLayout`, `layouts/adminLayout`, `utils/sentry.js` |
| 2026-11-27 | `?redirect=/\evil.com` qua được kiểm tra "bắt đầu bằng `/`, không phải `//`": trình duyệt coi `\` như `/` nên sau đăng nhập bị đưa sang trang ngoài (open redirect, cùng dạng CVE của react-router) | Đường dẫn lấy từ URL / dữ liệu để `navigate()` hay `<Link>` phải qua `safeRedirectPath()` (`utils/session.js`): chặn `//`, `\`, ký tự điều khiển. Giữ react-router ≥ 7.18 | `hooks/useAuth.js`, `utils/session.js` |
| 2026-11-27 | 16 hàm `helpers/` không có test (R9) và `scholarshipDetail/helpers` import `../../../utils/…` vì `node --test` không hiểu `~/`, import không đuôi, `import.meta.env`; CI cũ không chạy test FE nên không ai thấy | Test FE chạy bằng `npm test` (nạp `testRegister.js` → `testAliasLoader.js` hiểu `~/`, import không đuôi/theo thư mục, `import.meta.env`). Helper luôn import `~/`; không đổi import để chiều công cụ test. CI job Frontend chạy `npm test`, job Harness chặn helper mới thiếu test | 16 file `*.test.js` ở `layouts/userLayout`, `pages/{applicationDetail, applications, deadlines, profile, scholarshipDetail}` |
| 2026-11-24 | Chunk vào trang đầu 629kB: `userLayout` import tĩnh `ChatFAB` nên `framer-motion` (~450kB mã nguồn) tải ở mọi trang; dữ liệu demo nằm trong bản thật | Layout / `main.jsx` / `apiClient` không import tĩnh component hay module chỉ phục vụ một tính năng phụ hoặc bản demo: dùng `lazy()` / `await import()`. Thư viện vendor tách chunk qua `manualChunks` (`vite.config.js`). Đo lại bằng sourcemap trước khi thêm import nặng vào layout | `layouts/userLayout`, `main.jsx`, `utils/apiClient.js`, `vite.config.js` |
| 2026-11-24 | Trang chat đọc `err.response?.status` nhưng `apiClient` reject bằng `Error` kèm `status` (không có `response`) → nhánh 429/401/503 không bao giờ chạy, mọi lỗi hiện "sự cố kết nối" | Lỗi từ service/hook đọc `err.status` (có thể `?? err.response?.status`); không giả định lỗi axios thô sau interceptor | `pages/chat` |
| 2026-11-24 | Đăng xuất rồi đăng nhập tài khoản khác trong cùng tab vẫn thấy đơn / đã lưu / thông báo của người trước (cache TanStack Query không bị xóa); hết phiên trên bản `/SchoolarsGo/` chuyển tới `/login` (404) và `redirect` lặp base | Mọi chỗ đổi người dùng (đăng nhập, đăng ký, đăng xuất) gọi `queryClient.clear()`; URL dựng bằng tay ngoài router phải tính `import.meta.env.BASE_URL` (dùng `buildLoginUrl` ở `utils/session.js`) | `hooks/useAuth.js`, `utils/apiClient.js`, `utils/session.js` |
| 2026-11-24 | Sentry ghi URL đầy đủ (trang, Referer, breadcrumb điều hướng/fetch) nên token trong link `/resetPassword?token=…` bị gửi lên bên thứ ba | Mọi dữ liệu gửi dịch vụ ngoài (Sentry, analytics) đi qua `scrubSentryEvent` / `scrubBreadcrumb` (`utils/sentry.js`); route mới nhận token qua URL phải được che bởi `scrubUrl` | `main.jsx`, `utils/sentry.js` |
| 2026-11-21 | Kích thước pixel cứng `[Npx]` xuất hiện rải rác tại 41 file ở pages, layouts, components; gây phân mảnh thiết kế, khó bảo trì và vi phạm quy ước token chuẩn Design System v2 | Chuẩn hóa toàn bộ kích thước về token cấu hình trong `frontend/tailwind.config.js` (`fontSize`: `ui`, `ui-lg`, `label`, `micro`, `stat`, `hero-title`; `width`: `menu`, `action-panel`, `detail-panel`, `user-menu`; `height`: `calendar`, `nav`, `control`; `spacing`: `sticky`, `filter`, `4.5`, `21`) hoặc bội số của 4; triệt tiêu hoàn toàn `[Npx]` (R4) | `frontend/tailwind.config.js`, 25 file trong `pages/`, 6 file trong `layouts/`, 10 file trong `components/` |
| 2026-11-21 | Lề âm `-mx-4 -mt-4 sm:-mx-6 sm:-mt-6 lg:-mx-8 lg:-mt-8` tự bù trừ padding layout bị lặp ở `detailHeader` và `detailSkeleton`, vi phạm tính độc lập layout của component | Tạo component dùng chung `PageBand` tự quản lý cặp lề âm + padding bù trừ cho layout, component con không tự dùng lề âm bù layout cha (R5) | `components/common/pageBand`, `pages/scholarshipDetail/components/{detailHeader, detailSkeleton}` |
| 2026-11-21 | ActionPanel chứa try/catch rỗng, gọi safeUrl lặp hai lần, nhánh đếm ngược lặp cấu trúc, nút bấm vượt chuẩn 44px; chứa comment roadmap trong JSX | Tách hook useCreateApplicationAction, helper getPrimaryLink, component deadlineCountdown, tạo externalLink dùng chung, chuẩn hóa nút h-10 (R1, R3, R7, R8) | components/common/externalLink, scholarshipDetail/components/{actionPanel, deadlineCountdown}, hooks/useCreateApplicationAction, helpers/getPrimaryLink |
| 2026-11-21 | DetailHeader tự dựng mảng tiles có ternary lồng, hardcode nhãn/fallback, ternary đổi variant badge; badge coverage trùng lặp trên tiêu đề | Tách hàm thuần buildHeaderTiles, tách constants headerLabels/scopeVariant, bỏ badge coverage trùng, thu gọn layout ô hiển thị (R1, R3) | pages/scholarshipDetail/components/detailHeader, helpers/buildHeaderTiles, constants/{headerLabels, scopeVariant} |
| 2026-11-21 | Đường dẫn và điều hướng bị gõ tay rải rác (`to="/..."`, `navigate('/...')`) ở >20 file; menu người dùng chứa liên kết chết tới `/settings` và `/settings/notifications` chưa có trong router | Chuẩn hóa toàn bộ điều hướng qua hằng số đóng băng `ROUTES` trong `src/utils/routes.js`; vô hiệu hóa liên kết chưa có trong menu tài khoản (R6) | `utils/routes.js`, 21 file trang/layout và các hook liên quan |
| 2026-11-21 | Nhánh `daysLeft === null / 0 / n` và câu chữ hạn nộp bị chép lặp ở 4 file (`deadlineBadge`, `notificationItem`, `actionPanel`, `detailHeader`) với 3 cách gọi khác nhau ("Chưa rõ hạn nộp", "Chưa công bố hạn nộp", "Chưa công bố") | Tập trung logic trạng thái hạn nộp vào một hàm thuần `getDeadlineLabel(deadline, today)` trong `src/utils/scholarship.js`, chuẩn hóa nhãn chưa có hạn thành "Chưa công bố" (R2, R11) | `utils/scholarship.js`, `components/scholarship/deadlineBadge`, `notificationMenu`, `scholarshipDetail` |
| 2026-11-21 | Bản đồ màu mức gấp (`tone → class`) bị chép lặp ở 4 nơi (`detailHeader`, `actionPanel`, `notificationItem`, `toneDot`); tên biến phân tán (`TONE_TEXT`, `TONE_BOX`, `TONE_DOT`, `TONE_CLASS`) | Gom toàn bộ bản đồ màu mức gấp về một hằng số duy nhất `TONE_CLASS` (`{ urgent, soon, open, neutral, brand }` -> `{ text, box, dot }`) trong `src/utils/palette.js` (R2) | `utils/palette.js`, `scholarshipDetail`, `notificationMenu`, `deadlines` |
| 2026-11-21 | File phụ (`helper*.js`, `constants.js`, `navConfig.js`, `use*.js`) đặt lẻ cạnh `index.jsx`; hàm và hằng số bị gộp lẫn lộn (`statusLabel` trong `constants.js`, `FOLLOW_UP_DAYS` trong `helper.js`); tồn tại code thừa (`formatFileSize` trong profile) | Bắt buộc cấu trúc thư mục trang/layout theo `components/ hooks/ helpers/ constants/` (mỗi thư mục có `index.js` re-export). Mỗi file một hàm/hằng số duy nhất <= 200 dòng. Không để file lẻ ở cấp gốc trang (R10, R11) | `pages/{applications, applicationDetail, scholarshipDetail, profile, deadlines}`, `layouts/{userLayout, adminLayout}` |
| 2026-11-20 | Cookie `accessToken` hết hạn (server báo `ACCESS_TOKEN_MISSING`) nhưng FE chỉ refresh khi `EXPIRED` → bị đăng xuất | Interceptor refresh với **cả hai** mã `ACCESS_TOKEN_EXPIRED` và `ACCESS_TOKEN_MISSING` (`REFRESHABLE_CODES`) | `utils/apiClient.js` |
