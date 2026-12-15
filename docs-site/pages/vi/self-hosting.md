<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Tự lưu trữ
description: Cài đặt và chạy Locker của riêng bạn với nginx hoặc Apache, có hoặc không có Tor.

PrivacySafe Locker là phần mềm tự do và nguồn mở 100% (FLOSS), theo GNU AGPL phiên bản 3 trở lên. Hãy chạy máy chủ của riêng bạn.

## Yêu cầu

Bạn cần một máy chủ mới chạy Ubuntu 24.04 hoặc 26.04 LTS, Debian 13, Debian unstable hoặc Trisquel 12. Thiết lập bản ghi DNS cho tên miền và bí danh `www.` của nó. Mở cổng 80 và 443 và bảo đảm có thể truy cập SSH. Docker cũng được hỗ trợ.

## Cài đặt

```bash
sudo ./install.sh
```

Nhập tên miền chính (ví dụ `privacysafe.example`). Chọn có phục vụ bí danh `www.` chuyển hướng về tên miền chính hay không. Nhập địa chỉ email để nhận thông báo chứng chỉ. Trình cài đặt kiểm tra máy chủ trước khi thay đổi bất cứ thứ gì và dừng nếu có kiểm tra thất bại. Sau đó nó cài đặt mọi thứ, xác minh và hiển thị địa chỉ onion. Xem `deploy/FRESH_OS_INSTALL.md` trong mã nguồn cho cài đặt không giám sát và các tùy chọn khác. Thiết lập có hướng dẫn gồm chín bước ngắn: kiểu triển khai, các gói dịch vụ, địa chỉ trang web và máy chủ web, HTTPS, Tor, thông tin liên hệ công khai, bảo vệ chống lạm dụng, cập nhật bảo mật, và xem lại mọi thay đổi trước khi cài đặt bất cứ thứ gì. Liên kết ngắn được bật theo mặc định. Ở bước 3, bạn có thể nhập một tên miền ngắn của riêng mình để có liên kết ngắn hơn nữa; tên miền này chỉ chuyển hướng đến Locker của bạn, và khách truy cập qua onion luôn nhận liên kết onion. Giá thị trường là tùy chọn và được đặt trong phần cài đặt nâng cao. Cuối cùng, nó kiểm tra rằng mọi thứ thực sự hoạt động, không chỉ đang chạy.

Các bản cài mới là một bản triển khai **TEST** miễn phí, mở cho mọi người: 25 MB mỗi Locker, lưu tối đa 3 ngày. Chọn **PRODUCTION** (`--production`) để có truy cập theo lời mời, các gói và ủy quyền tải lên ẩn danh.

## Những gì nó thiết lập

- **Locker** chạy bằng tài khoản dịch vụ. Nó lưu Locker đã mã hóa trong một thư mục riêng có tên ngẫu nhiên bên trong thư mục dữ liệu (mặc định `/var/lib/privacysafe-locker`; dùng `--data-dir` để đổi và `--prefix` cho vị trí ứng dụng). Trình cài đặt tạo thư mục một lần, và thư mục không bao giờ bị đổi tên.
- **nginx hoặc Apache**, được gia cố với chỉ TLS 1.3, HSTS, tiêu đề bảo mật nghiêm ngặt và **tắt nhật ký truy cập**. Tên máy chủ không xác định và địa chỉ IP trần bị từ chối.
- **Trang onion trên Tor** cho toàn bộ Locker, được thông báo tới Tor Browser.
- **Chứng chỉ** từ Let's Encrypt, tự động gia hạn.
- **Cập nhật**: Trình cài đặt cập nhật mọi gói trước. nginx và tor lấy từ dự án của chúng. Bản cập nhật bảo mật được cài tự động, kể cả bản cập nhật Node.js.
- **Dọn dẹp** các Locker đã hết hạn.
- **Chống lạm dụng**: chặn tự động trong thời gian ngắn các nguồn gửi yêu cầu ồ ạt vào trang (chỉ trong bộ nhớ, không bao giờ ghi nhật ký) và các lệnh chặn bạn tự đặt. Xem `docs/ABUSE_PROTECTION.md` trong mã nguồn.

## Cấu hình

Đặt thời gian lưu giữ, kích thước tệp, giới hạn tốc độ, liên kết ngắn, quyền truy cập, gói và kết nối WordPress trong `server.conf`. Tệp này cũng đặt địa chỉ hướng dẫn trợ giúp và địa chỉ onion của các trang liên kết cho người truy cập qua Tor. Xem `docs/CONFIGURATION.md` trong mã nguồn.

Quản lý máy chủ qua SSH bằng `privacysafe-locker-admin`. Xem [Quản trị](administration.html).

## Lấy mã nguồn

Lấy mã nguồn từ [github.com/PrivacySafe/privacysafe-locker](https://github.com/PrivacySafe/privacysafe-locker), cấp phép theo GNU AGPL phiên bản 3 trở lên.

## Nearby (thử nghiệm)

Nearby đang ở giai đoạn beta và được bật theo mặc định. Để tắt, đặt `"nearby": {"enabled": false}` trong cài đặt máy chủ và khởi động lại máy chủ. Mỗi người cũng có thể tắt nó trong Chuyển cục bộ. Dịch vụ onion không bao giờ cung cấp Nearby.
