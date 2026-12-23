# Trang chủ mới: hướng 2, con ma trên nền tối

Người dùng đã duyệt ngày 2026-12-23 qua ảnh mẫu. Người đọc chính là nhà tuyển dụng.

## Nội dung
- Trang chủ gồm: câu giới thiệu, kỹ năng, kinh nghiệm, liên hệ. Chưa có phần dự án.
- Chỉ ghi điều có thật. Phần nào chưa có dữ liệu thì ẩn: kinh nghiệm, email, nút xem CV.
- Chữ sửa được trong trang quản trị (Quản lý bản dịch). Kinh nghiệm và công nghệ nằm ở `src/lib/profile.ts`.
- Email: hằng số `CONTACT_EMAIL`, sửa trong trang quản trị hoặc biến `VITE_CONTACT_EMAIL`.

## Hình thức
- Màu lấy từ logo: mực `#15122e`, tím sáng `#262050`, sương `#bdb8dc`, trắng. Đỏ `#e8434f` chỉ có ở lưỡi con ma.
- Chữ: Unbounded cho tiêu đề, Wix Madefor Display cho nội dung. Phông tự lưu trong web.
- Điểm nhấn duy nhất: con ma lớn, mắt nhìn theo con trỏ. Tắt khi máy bật giảm chuyển động.
- Trang chủ chỉ có nền tối. Trang công cụ và quản trị giữ nút sáng/tối.

## Kỹ thuật
- Trang chủ không tải antd, react-pdf hay Firebase Auth khi chưa cần. Firestore tải sau khi trang đã hiện.
- Trang đếm ngày: số ngày còn lại hiện trước, phần cài đặt ở dưới.
- `vercel.json` chuyển mọi đường dẫn về `index.html` để mở thẳng `/demngayraquan` không bị 404.

## Không làm
- Không đổi mô hình quyền, luật Firestore hay dữ liệu đang có.
