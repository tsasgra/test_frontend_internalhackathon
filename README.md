# 💸 SmartWallet — Ứng dụng Quản lý Chi tiêu Thông minh (Full-stack)

Ứng dụng web quản lý tài chính cá nhân thông minh dành cho sinh viên (Frontend SPA + Backend Flask REST API + Cơ sở dữ liệu SQLite + Kho lưu trữ hóa đơn ảnh & bản sao lưu snapshot).

## ✨ Tính năng theo mức độ ưu tiên

### P0 — Chức năng bắt buộc (Core MVP)
- **Nhập liệu ngôn ngữ tự nhiên (Conversational Logging) & Tự phân loại danh mục**: Gõ hoặc nói tiếng Việt tự nhiên (vd: `"Vừa ăn trưa 35k với bạn, trà sữa 45k"`, `"Mẹ gửi 3 triệu"`), tự bóc tách số tiền, ngày tháng, nội dung và phân loại vào 4 nhóm (*Cố định, Thiết yếu, Học tập, Hưởng thụ*).
- **Quét hóa đơn tự động (OCR) & Lưu chứng từ**: Kéo thả hoặc chụp ảnh hóa đơn giấy, chuyển khoản ngân hàng, đơn Shopee/TikTok Shop (Tesseract.js tiếng Việt + 3 mẫu demo sẵn), tự động nhận diện BNPL và **lưu ảnh gốc vào Kho lưu trữ máy chủ** gắn kèm giao dịch.
- **Ngân sách thông minh & Bảng điều khiển trực quan**: Đề xuất hạn mức tự động theo **Quy tắc 50/30/20** hoặc **6 chiếc lọ**, biểu đồ thời gian thực (Chart.js) và **Chỉ số sức khỏe tài chính (Financial Health Score)**.
- **Sổ theo dõi công nợ & chi phí định kỳ**: Quản lý tiền trọ, học phí, nợ bạn bè, trả góp BNPL/thẻ tín dụng, dòng thời gian 30 ngày, nhắc hạn tự động và ghi nhận thanh toán 1 chạm.
- **Chốt chặn an toàn trước khi mua sắm (Pre-purchase Safety Check)**: Nhập hoặc quét ảnh món đồ, so sánh **Trả thẳng vs Trả góp BNPL**, mô phỏng tác động lên tiền ăn/tiền trọ theo từng tuần.

### P1 — Chức năng quan trọng (Differentiators)
- **Dự báo dòng tiền (Cashflow Forecasting)**: Mô hình chuỗi thời gian EWMA + mùa vụ theo thứ trong tuần, dự báo số dư mốc ngày 15 & cuối tháng kèm vùng tin cậy và thanh trượt mô phỏng cắt giảm chi tiêu.
- **Phát hiện bất thường & Trợ lý cố vấn AI**: Cảnh báo sớm khi chi tiêu tăng đột biến hoặc vượt nhịp ngân sách; chat cố vấn đời thường (mẹo nấu ăn, thứ tự ưu tiên trả nợ).
- **Hũ tiết kiệm mục tiêu (Savings Goals)**: Quản lý hũ laptop, học phí, quỹ khẩn cấp với bình mực nước trực quan và tự tính mức trích hàng tuần/tháng.

### P2 — Backend, Kho lưu trữ & Cài đặt
- **Backend REST API (Python + Flask)** đồng bộ trực tiếp xuống **SQLite** (`backend/storage/smartwallet.db`), tự động fallback sang LocalStorage khi chạy offline.
- **Kho lưu trữ (`#/vault`)**:
  - **Kho hóa đơn & chứng từ ảnh** (`backend/storage/uploads/`): Xác thực ảnh bằng Pillow, xem ảnh gốc, tải về, đính kèm trực tiếp với giao dịch và xóa sạch.
  - **Kho bản sao lưu Server** (`backend/storage/backups/`): Tạo snapshot JSON có gắn nhãn trên server, xem thông số, khôi phục 1 chạm hoặc tải về.
- Cài đặt hồ sơ, nguồn thu nhập định kỳ, Light/Dark mode, xuất CSV.

## 🚀 Cách chạy (Full-stack)

```bash
# 1. Cài đặt thư viện Python (chỉ cần chạy lần đầu)
pip install -r backend/requirements.txt

# 2. Khởi động Backend API + SQLite + Frontend
python backend/app.py
```

Mở trình duyệt tại: **http://127.0.0.1:5000**

*(Nếu chỉ mở tĩnh `index.html` không chạy backend, ứng dụng tự động chuyển sang chế độ Offline dùng LocalStorage.)*

## 🔌 REST API chính

| Nhóm | Endpoint | Mô tả |
| :--- | :--- | :--- |
| Hệ thống | `GET /api/health`, `GET /api/storage/stats` | Kiểm tra server & thống kê dung lượng SQLite / kho tệp |
| Trạng thái | `GET /api/state`, `PUT /api/state`, `POST /api/state/reset` | Đồng bộ / khôi phục dữ liệu mẫu 75 ngày |
| Giao dịch | `GET/POST /api/transactions`, `PUT/DELETE /api/transactions/:id` | CRUD giao dịch kèm bộ lọc |
| Công nợ | `POST /api/debts/:id/pay` | Thanh toán khoản nợ nguyên tử (tạo GD + cập nhật kỳ hạn) |
| Kho hóa đơn | `GET/POST /api/receipts`, `GET /api/receipts/:id/file`, `DELETE /api/receipts/:id` | Upload, xem, tải và xóa ảnh hóa đơn |
| Kho sao lưu | `GET/POST /api/backups`, `POST /api/backups/:name/restore`, `GET /api/backups/:name/download` | Tạo, khôi phục và tải snapshot server |

## 📁 Cấu trúc thư mục

```text
├── index.html                  # Giao diện SPA
├── css/styles.css              # Design system Light/Dark, responsive
├── js/
│   ├── utils.js                # Tiện ích định dạng VND, ngày chu kỳ, chuẩn hóa tiếng Việt
│   ├── api.js                  # REST API client + tự phát hiện backend / offline fallback
│   ├── data.js                 # Danh mục, quy tắc ngân sách, Store đồng bộ API + LocalStorage
│   ├── ai.js                   # NLP parser, OCR extractor, Health Score, EWMA Forecast, BNPL Simulator
│   ├── views.js                # Dashboard, Nhập chi tiêu (NLP/OCR/Manual), Giao dịch, Ngân sách
│   ├── views2.js               # Nợ, Kiểm tra trước khi mua, Dự báo, Cố vấn AI, Hũ tiết kiệm, Kho lưu trữ, Cài đặt
│   └── app.js                  # Hash router, Modal/Toast, Ghi nhanh, xem ảnh hóa đơn
└── backend/
    ├── app.py                  # Flask REST API & static file server
    ├── db.py                   # SQLite ORM/repository, 75-day seeder, Backup manager
    ├── schema.sql              # Lược đồ bảng SQLite (settings, incomes, budget_limits, transactions, debts, goals, receipts, ...)
    ├── requirements.txt        # Phụ thuộc Python
    └── storage/                # Kho lưu trữ cục bộ (smartwallet.db, uploads/, backups/)
```
