# Nhà mình 30 ngày – Kiểm tra & cam kết hằng ngày cho con

Phiên bản **2.5.0** · Giao diện GitHub Pages + Google Apps Script + Google Sheets.

---

## PHẦN A – TRIỂN KHAI TỪ ĐẦU (làm một lần, khoảng 30 phút)

Cần có: 1 tài khoản Google (của bố, dùng làm chủ dữ liệu), 1 tài khoản GitHub, máy tính có trình duyệt Chrome hoặc Safari.

### Bước 1 – Tạo Google Sheet
1. Vào **sheets.google.com** bằng tài khoản của bố → **Trang tính trống**.
2. Đặt tên file, ví dụ `NHA_MINH_30_NGAY`. Không cần tạo sheet hay cột nào, setup sẽ tự làm.

### Bước 2 – Dán code Apps Script
1. Trong Google Sheet vừa tạo: **Tiện ích mở rộng → Apps Script**.
2. Ở khung bên trái, file `Mã.gs` (hoặc `Code.gs`) đã có sẵn: xoá hết nội dung, rồi dán toàn bộ nội dung file **`Code.gs`** trong gói Apps Script vào.
3. Bấm dấu **＋** cạnh “Tệp” → **Tập lệnh** → đặt tên `Data` → dán toàn bộ nội dung file **`Data.gs`**.
4. Bấm biểu tượng **💾 Lưu**.

### Bước 3 – Chạy setup
1. Ở thanh trên cùng, chọn hàm **`setup`** → bấm **▶ Chạy**.
2. Lần đầu, Google hỏi quyền: **Xem lại quyền** → chọn tài khoản → **Nâng cao** → **Đi tới … (không an toàn)** → **Cho phép**. Đây là script của chính bạn nên bước này an toàn.
3. Chạy xong, quay lại Google Sheet sẽ thấy hộp thoại **Setup xong**. Ở cuối nhật ký thực thi trong Apps Script cũng có nội dung đó. **Ghi lại 4 mật khẩu tạm**: `bo`, `me`, `contrai`, `congai`.
4. Setup đã tự tạo:
   - 15 sheet dữ liệu.
   - 3 mức kỷ luật, danh mục 10 việc nhà.
   - 2 **bảng cam kết** (mỗi con 1 bảng, 6 cam kết và 3 mốc khen thưởng).
   - **Bộ 1** (lớp 11) và **Bộ 2** (lớp 9), mỗi bộ 30 ngày × 5 câu trắc nghiệm + 1 câu tự luận.
   - Giao **Bộ 1 + bảng cam kết con trai** cho con trai, **Bộ 2 + bảng cam kết con gái** cho con gái, bắt đầu **từ ngày mai**.

### Bước 3b – (Nên làm) Bật “giữ ấm” cho app mở nhanh
Trong Apps Script, chọn hàm **`taoTriggerGiuAm`** → **▶ Chạy** (cấp quyền nếu được hỏi). Hàm này tạo một lịch chạy 10 phút/lần để máy chủ luôn sẵn sàng và dữ liệu luôn nằm sẵn trong bộ nhớ đệm. Nhờ vậy, lần mở đầu tiên trong ngày cũng nhanh. Chỉ cần chạy một lần.

### Bước 4 – Deploy Web App
1. Trong Apps Script: **Triển khai → Tùy chọn triển khai mới**.
2. Bấm ⚙️ cạnh “Chọn loại” → **Ứng dụng web**.
3. Mô tả: `v2.0.0`. **Thực thi với tư cách: Tôi**. **Ai có quyền truy cập: Bất kỳ ai**.
4. Bấm **Triển khai**, rồi **sao chép URL ứng dụng web** (kết thúc bằng `/exec`).
5. Kiểm tra: dán URL vào trình duyệt, phải thấy dòng `{"ok":true,...,"apiMajor":2}`.

### Bước 5 – Đưa giao diện lên GitHub Pages
1. Vào **github.com** → **New repository** → tên `nha-minh-30-ngay` → **Public** → **Create repository**.
2. Giải nén gói **`NHA_MINH_30_NGAY_GITHUB_FRONTEND_UPLOAD.zip`** trên máy tính.
3. File `assets/js/config.js` **đã có sẵn URL /exec** của anh/chị (`…AKfycbw6Q4gg…/exec`). Chỉ sửa nếu sau này tạo bản triển khai **mới** (URL khác). Còn khi chọn “Quản lý triển khai → Phiên bản mới” thì URL giữ nguyên, không cần sửa.
4. Trên trang repo: **Add file → Upload files** → kéo **toàn bộ nội dung bên trong** thư mục đã giải nén vào (gồm `index.html`, `manifest.webmanifest`, `README.md`, thư mục `assets`) → **Commit changes**.
5. **Settings → Pages** → Source: **Deploy from a branch** → Branch: **main**, thư mục **/ (root)** → **Save**.
6. Chờ 1–2 phút, trang hiện link dạng `https://<tên-github>.github.io/nha-minh-30-ngay/`.

### Bước 6 – Cài app lên iPhone (bố, mẹ, hai con)
1. Mở link GitHub Pages bằng **Safari** → nút **Chia sẻ** → **Thêm vào MH chính** → **Thêm**.
2. Mở app từ Màn hình chính, đăng nhập bằng tài khoản và mật khẩu tạm.
3. Vào **Setting → Đổi mật khẩu** (tối thiểu 8 ký tự). Mỗi người tự làm trên máy của mình.

### Bước 7 – Thiết lập lần đầu (bố – admin)
1. **Quản lý → Tài khoản & phân quyền:** sửa họ tên hiển thị của hai con, thêm tài khoản cho ông bà… nếu cần.
2. **Quản lý → Bộ câu hỏi:** kiểm tra bộ và ngày bắt đầu của từng con, đổi nếu muốn.
3. **Quản lý → Bảng cam kết & khen thưởng:** chỉnh cam kết, số phút và các mốc thưởng cho phù hợp.
4. **Quản lý → Danh mục việc nhà:** thêm hoặc bớt các việc để con chọn.
5. **Quản lý → Cấu hình chung:** giờ mở/đóng bài, tỉ lệ Đạt, phiên đăng nhập (mặc định 30 phút).
6. Mỗi con đăng nhập, **ký cam kết của đợt**, rồi từ ngày bắt đầu làm bài mỗi tối.

> **Kiểm tra trước khi dùng thật (nên làm):** đăng nhập `contrai` trên một máy, `bo` trên máy khác. Con ký cam kết. Bố vào Bộ câu hỏi, bấm **Đổi bộ** cho con trai, chọn lại đúng bộ và bảng cam kết, ngày bắt đầu là **hôm nay**. Con làm thử một bài. Bố kiểm tra bài ở mục Hôm nay. Muốn làm lại từ đầu sau khi thử: xoá các dòng dữ liệu (giữ dòng tiêu đề) trong các sheet `BAI_LAM`, `VI_PHAM`, `KY_CAM_KET`, `KHEN_THUONG`, rồi chọn lại bộ cho con.

---

## PHẦN B – BỘ CÂU HỎI (bộ 1, bộ 2, bộ 3…)

Vào **Quản lý → Bộ câu hỏi**.

| Việc | Cách làm |
|---|---|
| **Tạo bộ mới** | **＋ Tạo bộ mới từ Excel** → đặt tên (ví dụ “Bộ 3 – Toán lớp 11”) → **Chọn file**. App báo trước số câu, số ngày và lỗi kèm số dòng. Bấm xác nhận thì bộ mới được tạo. |
| **File mẫu** | **⬇️ File mẫu**: file Excel có sẵn cột, ví dụ và sheet hướng dẫn. Có thể soạn trên máy tính bằng Excel hoặc Google Sheets. |
| **Chọn bộ cho con** | Ở thẻ **Con trai** hoặc **Con gái** → **Đổi bộ** → chọn bộ, **bảng cam kết** và **ngày bắt đầu**. Mỗi con có bộ và lịch riêng, hai con có thể dùng chung một bộ. Bộ đang chạy tự kết thúc vào ngày trước ngày bắt đầu mới. |
| **📅 Ngày & giờ** | Nút riêng trên thẻ mỗi con (màn **Hôm nay** và màn **Bộ câu hỏi**). Đổi **ngày bắt đầu** của con đó: đợt chưa bắt đầu thì dời ngày; đợt đang chạy thì con làm lại từ ngày 1, kết quả cũ vẫn giữ. Đổi **giờ mở / giờ đóng bài** (áp dụng chung cho cả hai con). |
| **Dừng / Huỷ** | **Dừng** bộ đang dùng. Nếu hôm nay con chưa nộp thì hôm nay không bị tính là bỏ lỡ. **Huỷ** bộ sắp tới. |
| **Xem / sửa từng ngày** | **Xem / sửa** → chọn ngày → sửa câu hỏi, lựa chọn, đáp án (bấm chữ A/B/C/D). |
| **Cập nhật cả bộ bằng Excel** | **⬇️ Excel** để tải bộ về → sửa → **Xem / sửa → Cập nhật bộ này từ Excel**. Dòng trùng `ngay` + `stt` sẽ được sửa, dòng mới được thêm (thêm được cả ngày mới). |
| **Đổi tên** | Đổi tên và mô tả bộ. |
| **Xoá bộ** | Bộ **đang dùng hoặc sắp dùng thì không xoá được** (phải đổi hoặc dừng trước). Bộ chưa ai làm: xoá hẳn. Bộ đã có con làm: ẩn khỏi danh sách, kết quả cũ vẫn xem lại được. |

**Quy định của file Excel** (sheet `CAU_HOI`):

| Cột | Ý nghĩa |
|---|---|
| `ngay` | Ngày 1, 2, 3… liên tục, tối đa 100 ngày |
| `stt` | Thứ tự câu trong ngày, không trùng trong cùng ngày |
| `loai` | `tn` trắc nghiệm, `tl` tự luận. Để trống thì có A–D là trắc nghiệm, không có là tự luận |
| `chuDe` | Chủ đề của ngày, chỉ cần ghi ở 1 dòng |
| `cauHoi` | Nội dung câu hỏi |
| `A` `B` `C` `D` | Bốn lựa chọn khác nhau |
| `dapAn` | A, B, C hoặc D |

- Mỗi ngày có **1–10 câu trắc nghiệm** và **tối đa 1 câu tự luận**. Số câu mỗi ngày có thể khác nhau.
- **Đạt** khi số câu đúng ≥ **tỉ lệ Đạt** (mặc định 60%; 5 câu thì cần 3 câu).
- **Ngày đã có con làm bài thì bị khoá 🔒**, không sửa và không bị nhập đè, để điểm cũ luôn đúng.

Kèm theo gói: `Bo 1 goc lop 11.xlsx`, `Bo 2 goc lop 9.xlsx` (bản Excel của hai bộ gốc) và `File mau bo cau hoi.xlsx`.

---

## PHẦN B2 – BẢNG CAM KẾT, KHEN THƯỞNG, VIỆC NHÀ

**Bảng cam kết theo đợt** (Quản lý → Bảng cam kết & khen thưởng)
- Mỗi **đợt** (một bộ câu hỏi giao cho một con, từ ngày bắt đầu) dùng **một bảng cam kết**. Bảng gồm các **cam kết** và các **mốc khen thưởng**. Mức kỷ luật dùng chung cho mọi bảng.
- **Tạo bảng mới:** bắt đầu từ bảng trống hoặc **sao chép** một bảng cũ rồi sửa. Nút **Nhân bản** làm nhanh việc này.
- **Cam kết** có 3 cách tự đánh giá mỗi ngày:
  - Giữ / không giữ.
  - **Tối đa** (ví dụ giải trí ≤ 60 phút).
  - **Tối thiểu** (ví dụ tự học ≥ 120 phút).
  
  Mỗi cam kết gắn với một mức kỷ luật và bật/tắt được.
- **Con ký riêng cho từng đợt.** Khi bắt đầu đợt mới hoặc khi bố mẹ **đổi bảng** của đợt (ở thẻ con trong mục Bộ câu hỏi, link “đổi bảng”), con phải ký lại thì mới làm bài được. Bản đã ký được lưu nguyên kèm thời điểm ký.
- Không xoá được bảng đang dùng hoặc sắp dùng.

**Khen thưởng theo mốc**
- **Ngày tốt** = con nộp bài, Đạt và không có vi phạm (vi phạm được bố mẹ **Miễn** thì không tính).
- Hai loại mốc:
  - **N ngày tốt liên tiếp**.
  - **N ngày tốt trong đợt** (cộng dồn).
  
  Mỗi mốc có phần thưởng riêng.
- Khi con chạm mốc, app **tự ghi nhận**. Con thấy lời chúc mừng ngay sau khi nộp bài, kèm thanh tiến độ các mốc ở mục Hành trình.
- Bố mẹ thấy “🎁 khen thưởng chờ trao” ở mục Hôm nay. Ở mục Toàn thời gian, bố mẹ bấm **Đã trao** (hoặc **Huỷ**). Mỗi mốc chỉ được ghi một lần trong một đợt.

**Việc nhà hằng ngày**
- Trong bài mỗi ngày có mục **🧹 Việc nhà hôm nay**: con bấm chọn các việc đã làm và ghi thêm việc khác. Sau khi nộp bài, con vẫn **Bổ sung** được đến hết ngày.
- Bố mẹ xem việc nhà trong chi tiết từng ngày. Mục Toàn thời gian có **thống kê theo đợt**: số ngày có làm, số lượt mỗi việc, và các ghi chú.
- Danh mục việc sửa ở Quản lý → Danh mục việc nhà.

---

**Hình thức kỷ luật** (Quản lý → Hình thức kỷ luật)
- Sửa **tên hình thức** và **biện pháp cụ thể** của từng mức. Thêm được tối đa 6 mức. Xoá được mức cao nhất nếu không còn cam kết hay cấu hình nào dùng mức đó.
- Vi phạm đã ghi trước khi sửa vẫn giữ nguyên biện pháp lúc ghi.

---

## PHẦN C – PHÂN QUYỀN

- **Con** chỉ thấy bài hôm nay của bộ đang được giao, hành trình và vi phạm của mình. Đáp án chỉ hiện sau khi nộp.
- **Người lớn** (bố, mẹ, ông bà…): admin bật/tắt từng quyền và chọn **được xem con nào**.

| Quyền | Được làm gì |
|---|---|
| Xem kết quả | Xem bài hằng ngày, toàn thời gian (theo từng đợt), xem bộ câu hỏi con đang dùng |
| Nhận xét & kỷ luật | Viết nhận xét, ghi vi phạm, đánh dấu “Đã thực hiện / Miễn”, đánh dấu khen thưởng “Đã trao / Huỷ” |
| Quản lý bộ câu hỏi | Tạo/nhập/sửa/xoá bộ, chọn bộ và ngày bắt đầu cho con (trong phạm vi con được xem) |
| Cam kết, khen thưởng & cấu hình | Tạo/sửa bảng cam kết, mốc khen thưởng, danh mục việc nhà, đổi bảng của đợt; giờ mở/đóng bài, tỉ lệ Đạt, phiên đăng nhập |
| Admin tài khoản | Tạo/sửa/khoá tài khoản, phân quyền, đặt lại mật khẩu |

Mặc định: `bo` có đủ quyền (admin); `me` có đủ quyền trừ admin.

Một số quy tắc:
- Đổi quyền hoặc khoá tài khoản có hiệu lực ngay.
- Luôn phải còn ít nhất 1 admin.
- Mỗi con chỉ có 1 tài khoản đang hoạt động.
- Sai mật khẩu 5 lần thì bị khoá đăng nhập 15 phút.
- Phiên đăng nhập 30 phút, tính từ thao tác cuối.

---

## PHẦN D – QUY TẮC TỰ ĐỘNG (đổi được trong Cấu hình chung)

- Mỗi ngày chỉ hiện bài của đúng ngày đó, bắt buộc nộp trong khung **giờ mở – giờ đóng** (mặc định 00:00–23:59). Không xem trước, không nộp lại.
- **Làm bù (bản 2.5):** ngày con bỏ lỡ, bố mẹ (quyền *Kỷ luật*) mở chi tiết ngày đó → **Cho làm bù**. Con thấy thẻ “Bài làm bù” ở màn Bài hôm nay, làm **một lần**, **hạn hết ngày bố mẹ bấm**, chỉ trắc nghiệm + tự luận. Làm bù không giới hạn giờ mở – đóng. Lỗi bỏ lỡ **vẫn giữ**; điểm bù dưới mức Đạt vẫn ghi vi phạm Mức 1; ngày làm bù **không tính ngày tốt**. Lưới ngày hiện màu tím “Làm bù”.
- Trắc nghiệm dưới tỉ lệ Đạt → **Mức 1**. Bỏ lỡ một ngày → **Mức 2**.
- Không giữ một cam kết → bị mức kỷ luật đã gắn với cam kết đó. Vi phạm cùng một cam kết từ lần thứ 3 trong 7 ngày → tăng 1 mức.
- Khen thưởng theo các mốc của bảng cam kết (xem phần B2).
- Mọi thay đổi đều được ghi vào sheet `NHAT_KY`: ai làm, lúc nào, nội dung cũ và mới.

---

## PHẦN E – CẬP NHẬT PHIÊN BẢN VỀ SAU

1. Apps Script: dán `Code.gs` mới → **Lưu** → chạy **`setup`** (an toàn, chỉ thêm phần còn thiếu, không ghi đè dữ liệu). Bản 2.5 cần chạy `setup` để tạo sheet `LAM_BU` và cột `lamBu`.
2. **Triển khai → Quản lý triển khai → ✏️ Sửa → Phiên bản: Phiên bản mới → Triển khai**. Làm vậy thì **URL /exec giữ nguyên**, không phải sửa `config.js`.
3. GitHub: tải lên các file mới. **Giữ nguyên `assets/js/config.js` của bạn**, vì file này có URL thật.
4. Trên iPhone: **đóng hẳn app rồi mở lại**. Đổi icon thì phải xoá app khỏi Màn hình chính rồi thêm lại.

**Tốc độ (bản 2.2)**
- Máy chủ giữ bản sao các bảng trong bộ nhớ đệm 10 phút. Hầu hết thao tác không phải đọc lại Google Sheet, nên mỗi màn hình mở nhanh hơn rõ rệt. Ghi dữ liệu qua app thì bộ nhớ đệm tự cập nhật ngay.
- **Sửa tay trong Google Sheet:** app tự nhận thay đổi ngay (hàm `onEdit`). Nếu chưa thấy, chạy hàm **`lamMoiDuLieu`** trong Apps Script, hoặc chờ tối đa 10 phút.
- Điện thoại nhớ dữ liệu màn hình đã xem. Mở lại app hay chuyển tab là hiện ngay, số liệu mới được tải ở nền rồi tự cập nhật. Đăng xuất thì dữ liệu nhớ trên máy được xoá.
- Đăng nhập hoặc mở lại app chỉ cần **1 lần gọi máy chủ** (lệnh `boot`): dữ liệu mọi màn được nạp sẵn, nên chuyển màn hiện ngay. Mỗi màn chỉ tự làm mới sau 30 giây; lưu dữ liệu thì làm mới ngay.
- Khi con đang làm bài, màn bài không bị vẽ lại, nên không nhảy trang và không mất đáp án đang chọn.

**Ghi chú kỹ thuật**
- Có **service worker** (`service-worker.js`). Nó lưu sẵn giao diện trong máy, nên bấm biểu tượng là màn đăng nhập hiện ngay, kể cả khi mạng yếu. Dữ liệu và Apps Script **không bao giờ** được lưu. Mỗi bản mới đổi `VERSION` trong file này cùng số `?v=` trong `index.html`, bản cũ tự bị thay.
- Thư viện đọc/ghi Excel (SheetJS) chỉ được tải khi bấm nhập/xuất.
- Bài con đang làm được tự lưu trong máy. Khi mất mạng, bài nộp nằm trong hàng đợi và tự gửi lại; nhờ `requestId` nên không bị trùng.
- Repo GitHub công khai không chứa mật khẩu hay Spreadsheet ID. Spreadsheet ID lưu trong Script Properties.
