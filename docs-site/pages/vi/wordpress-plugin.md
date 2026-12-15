<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Plugin WordPress
description: Quản lý quyền truy cập Locker trong WordPress. Gửi email thiết lập, đổi cấp độ và kết thúc hoặc thay thế quyền truy cập. Không có thanh toán, không truy cập tệp.

Plugin PrivacySafe Locker cho WordPress cho phép các trang cấp quyền truy cập Locker cho thành viên. Trang quyết định ai đủ điều kiện. Plugin thiết lập quyền truy cập và gửi email mời. Nó hoạt động trên mọi trang WordPress mà không cần plugin thương mại điện tử. Thanh toán được giữ riêng.

## Nó làm gì

- **Tạo quyền truy cập:** Tạo lời mời dùng một lần và gửi email liên kết thiết lập (`#invite=…`). Mở liên kết chỉ điền sẵn lời mời, còn chọn **{{ui:agContinue}}** mới sử dụng nó. Locker chỉ nhận giá trị băm của lời mời và cấp độ, không có tên, email hay ID WordPress. Email dùng ngôn ngữ WordPress của thành viên.
- **Thao tác hỗ trợ** trong hồ sơ của từng người dùng (cho người dùng có quyền *manage_privacysafe_locker*): gửi lại email thiết lập, hủy lời mời chưa dùng, đổi cấp độ, và **kết thúc quyền truy cập** hoặc **thay thế quyền truy cập** bằng lời mời mới sau khi kết thúc quyền cũ. Kết thúc quyền truy cập là vĩnh viễn và cần xác nhận.
- **Trạng thái hiện tại** hiển thị khi bộ phận hỗ trợ mở một hồ sơ: lời mời đang chờ, đang thiết lập, đang hoạt động, cần thiết lập hoặc không thể xác minh. Nếu ai đó tự thu hồi quyền truy cập, trạng thái sẽ phản ánh rằng nó không còn tồn tại. WordPress không nhận lý do.

Cấp quyền truy cập trong mã trang bằng `do_action( 'privacysafe_locker_provision', $user_id, 'Plus' );`. Cấp quyền tự động cho người đăng ký mới mặc định tắt, và chỉ áp dụng nếu trang đặt `PSL_LOCKER_AUTO_PROVISION_TIER`.

## Ranh giới

- Token của plugin có thể tạo lời mời, và kiểm tra, đổi cấp độ hoặc kết thúc quyền truy cập do nó tạo. Nó không thể tải lên, mở, liệt kê hay xóa Locker, không thể thấy liên kết hay khóa, không thể liệt kê các quyền truy cập, và không thể thấy quyền truy cập tạo bằng công cụ quản trị.
- Locker chỉ giữ dấu vân tay có khóa của token và các tham chiếu. WordPress giữ tham chiếu hiện tại của mỗi người dùng, đọc cấp độ từ Locker mà không lưu lại, và chỉ giữ bí mật lời mời cho đến khi gửi email. Không bên nào ghi nhật ký yêu cầu hay giữ lịch sử quyền truy cập trước đây.
- Yêu cầu dùng HTTPS có xác minh chứng chỉ và không chuyển hướng. Yêu cầu thất bại hoặc không bao giờ được trả lời không bao giờ được tính là quyền truy cập đã kết thúc. Phản hồi đến muộn không thể xóa quyền truy cập mới hơn.

## Thiết lập

1. Trên máy chủ Locker, chạy `privacysafe-locker-admin provision-token`. Đặt dòng được in ra vào `server.conf` và khởi động lại.
2. Trong `wp-config.php`, đặt `PSL_LOCKER_API_BASE` (`https://YOUR-LOCKER/api/provision`), `PSL_LOCKER_API_TOKEN` và `PSL_LOCKER_SITE_URL` (`https://YOUR-LOCKER`).
3. Kích hoạt plugin. Quản trị viên nhận được quyền. Cấp quyền cho nhân viên hỗ trợ khi cần.

Gỡ cài đặt sẽ xóa các liên kết và quyền của plugin. Quyền truy cập hiện có vẫn hoạt động cho đến khi bị kết thúc trong Locker.
