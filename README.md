# 💸 SmartWallet — Ứng dụng Quản lý Chi tiêu Thông minh (Frontend)

Ứng dụng web quản lý tài chính cá nhân thông minh dành cho sinh viên, xây dựng theo đặc tả 4 nhóm tính năng cốt lõi (Thu thập dữ liệu AI, Ngân sách & Dashboard, Kiểm soát nợ/BNPL & Dự báo dòng tiền, Cố vấn AI & Hũ tiết kiệm).

## ✨ Tính năng theo mức độ ưu tiên

### P0 — Chức năng bắt buộc (Core MVP)
- **Nhập liệu ngôn ngữ tự nhiên (Conversational Logging) & Tự phân loại danh mục**: Hỗ trợ gõ hoặc nói tiếng Việt tự nhiên (vd: `"Vừa ăn trưa 35k với bạn, grab về 25k"`, `"Mẹ gửi 3 triệu"`), tự bóc tách số tiền, ngày tháng, nội dung và phân loại vào 4 nhóm (*Cố định, Thiết yếu, Học tập, Hưởng thụ*).
- **Quét hóa đơn tự động (OCR)**: Kéo thả hoặc chụp ảnh hóa đơn giấy, ảnh chụp màn hình chuyển khoản ngân hàng, đơn Shopee/TikTok Shop (Tesseract.js tiếng Việt + 3 mẫu demo sẵn), tự nhận diện giao dịch BNPL.
- **Ngân sách thông minh & Bảng điều khiển trực quan**: Đề xuất hạn mức tự động theo **Quy tắc 50/30/20** hoặc **6 chiếc lọ**, biểu đồ thời gian thực (Chart.js) so sánh Thực tế vs Hạn mức, chi tiêu tích lũy, cơ cấu chi tiêu và **Chỉ số sức khỏe tài chính (Financial Health Score)**.
- **Sổ theo dõi công nợ & chi phí định kỳ**: Quản lý tiền trọ, học phí, nợ bạn bè, trả góp BNPL/thẻ tín dụng, dòng thời gian 30 ngày, nhắc hạn tự động và ghi nhận thanh toán 1 chạm.
- **Chốt chặn an toàn trước khi mua sắm (Pre-purchase Safety Check)**: Nhập hoặc quét ảnh món đồ, so sánh **Trả thẳng vs Trả góp BNPL**, mô phỏng tác động lên tiền ăn/tiền trọ theo từng tuần và gợi ý tạo hũ tiết kiệm thay thế.

### P1 — Chức năng quan trọng (Differentiators)
- **Dự báo dòng tiền (Cashflow Forecasting)**: Mô hình chuỗi thời gian EWMA + mùa vụ theo thứ trong tuần, dự báo số dư mốc ngày 15 & cuối tháng kèm vùng tin cậy và thanh trượt mô phỏng cắt giảm chi tiêu.
- **Phát hiện bất thường & Trợ lý cố vấn AI**: Cảnh báo sớm khi danh mục chi tiêu tăng đột biến hoặc vượt tốc độ ngân sách; chat cố vấn đời thường (mẹo nấu ăn bù vượt ngân sách, thứ tự ưu tiên trả nợ).
- **Hũ tiết kiệm mục tiêu (Savings Goals)**: Quản lý hũ laptop, học phí, quỹ khẩn cấp với bình mực nước trực quan và tự tính mức trích hàng tuần/tháng.

### P2 — Bổ trợ
- Hồ sơ cá nhân, quản lý nguồn thu nhập định kỳ, Light/Dark mode, xuất CSV giao dịch, sao lưu/khôi phục JSON, khôi phục dữ liệu mẫu 75 ngày.

## 🚀 Cách chạy

Không cần cài đặt build tools. Mở trực tiếp `index.html` hoặc chạy một HTTP server tĩnh:

```bash
# Python
python -m http.server 8080

# Hoặc VS Code Live Server
```

Sau đó truy cập `http://localhost:8080`.

## 📁 Cấu trúc thư mục

```text
├── index.html          # Giao diện chính (SPA)
├── css/styles.css      # Hệ thống giao diện Light/Dark, responsive
├── js/utils.js         # Tiện ích định dạng VND, ngày chu kỳ, chuẩn hóa tiếng Việt
├── js/data.js          # Danh mục, quy tắc ngân sách, LocalStorage Store, dữ liệu mẫu
├── js/ai.js            # NLP parser, OCR extractor, Health Score, EWMA Forecast, BNPL Simulator, Advisor
├── js/views.js         # Dashboard, Nhập chi tiêu (NLP/OCR/Manual), Giao dịch, Ngân sách
├── js/views2.js        # Nợ & Định kỳ, Kiểm tra trước khi mua, Dự báo, Cố vấn AI, Hũ tiết kiệm, Cài đặt
└── js/app.js           # Hash router, Modal/Toast, Ghi nhanh, thông báo
```
