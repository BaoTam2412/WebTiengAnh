# Project Rules - WebTiengAnh

## 1. Tech Stack
- Framework: React (Vite) + JavaScript (hoặc TypeScript nếu cần).
- Styling: Tailwind CSS + Lucide React (cho icon).
- State, Auth & Database: Xác thực tài khoản (Email/Mật khẩu + Google OAuth) và lưu trữ dữ liệu bộ thẻ/từ vựng trên **Supabase (PostgreSQL + Row Level Security)** để đồng bộ đa thiết bị; `localStorage` chỉ dùng cho tùy chọn giao diện nhẹ.
- Audio: Dùng Web Speech API (`window.speechSynthesis`) có sẵn của trình duyệt để phát âm từ vựng tiếng Anh.

## 2. Coding Standards
- Chia nhỏ component rõ ràng theo từng tính năng (`components/Flashcard`, `components/Learn`, `components/Test`, `components/DeckManager`).
- Giao diện người dùng (UI) hoàn toàn bằng Tiếng Việt, thiết kế hiện đại, tối giản, hỗ trợ tốt trên cả điện thoại và máy tính.
- Không dồn toàn bộ code vào `App.jsx`.

## 3. Design System (Anti-AI Slop)
- **Khóa bảng màu (ghi đè toàn bộ màu mặc định Tailwind)**:
  - Chỉ sử dụng các token màu giấy học tập ấm áp đã khóa trong `src/index.css`: `paper` (`#F7F5F0`), `surface` (`#FFFFFF`), `ink` (`#1C1B18`), `muted` (`#6E6A61`), `terracotta` (`#D95D39`), `sage` (`#2E6F40` cho đáp án đúng).
  - **Cấm tuyệt đối** mọi class màu mặc định của Tailwind như `indigo`, `purple`, `slate`, `gray`, `blue`, `violet`, `emerald`, v.v.
- **Cặp font chữ**:
  - `font-serif` (`Newsreader`) cho tiêu đề và từ vựng tiếng Anh chính (cảm giác sách từ điển).
  - `font-sans` (`IBM Plex Sans`) cho nghĩa tiếng Việt và giao diện điều khiển.
- **Ngôn ngữ Component phẳng, sắc sảo**:
  - Thống nhất dùng viền mảnh `1px solid` màu mực nhạt (`border-ink/15`), góc bo vừa phải (`rounded-md`, `rounded-sm` hoặc `rounded-none`).
  - **Cấm tuyệt đối**: `rounded-2xl`, `rounded-3xl`, `shadow-lg`, `shadow-xl`, `shadow-2xl`, và mọi loại màu `gradient` (`bg-gradient-*`, `from-*`, `to-*`).
- **Bố cục**:
  - Trang chủ dùng bố cục bất đối xứng (asymmetric layout): cột trái cố định thanh điều hướng / tạo bộ thẻ / bộ lọc, cột phải là không gian danh sách bộ từ vựng dạng lưới thẻ phẳng.
- **Copywriting**:
  - Nội dung chữ phải ngắn gọn, thực tế như người học tiếng Anh tự viết (ví dụ: `"Gõ nghĩa tiếng Việt"`, `"8 từ • Đã thuộc 3"`). Tránh câu khẩu hiệu sáo rỗng, hoa mỹ kiểu AI.

## 4. Workflow với AI
- Trước khi tạo cấu trúc dự án hoặc sửa đổi lớn, luôn trình bày kế hoạch (các file sẽ tạo/sửa) ngắn gọn để tôi duyệt trước.
- Làm cuốn chiếu từng tính năng một, đảm bảo chạy mượt không lỗi mới sang tính năng tiếp theo.
