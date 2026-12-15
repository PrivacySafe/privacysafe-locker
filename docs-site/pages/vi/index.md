<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: PrivacySafe Locker
menu: Tổng quan
description: Chia sẻ tệp, ghi chú và danh thiếp với mã hóa diễn ra ngay trên thiết bị của bạn.

Chia sẻ tệp, ghi chú và danh thiếp với PrivacySafe Locker. Mọi thứ đều **được mã hóa trên thiết bị của bạn** trước khi rời khỏi nó. Chia sẻ liên kết đầy đủ, hoặc yêu cầu thêm một khóa riêng, cụm mật khẩu hoặc cả hai. Máy chủ không thể đọc dữ liệu đã mã hóa, và sẽ xóa nó khi Locker hết hạn.

Locker dùng để **chia sẻ tạm thời, không phải để lưu trữ**. Hãy giữ bản sao riêng của mọi thứ bạn muốn giữ.

## Bắt đầu từ đây

| Tôi muốn | Đọc |
|---|---|
| Hiểu Locker hoạt động thế nào và cam kết gì | [Locker hoạt động thế nào](how-it-works.html), [Cam kết của chúng tôi](promises.html) |
| Xem tổng quan về quyền riêng tư, bảo mật và câu hỏi thường gặp | [Quyền riêng tư và bảo mật](privacy-and-security.html) |
| Kiểm tra chính xác cách nó mã hóa | [Cách mã hóa hoạt động](encryption.html) và [Mô hình mối đe dọa](threat-model.html) |
| Gửi tệp, ghi chú hoặc ảnh | [Bắt đầu](get-started.html) |
| Thêm cụm mật khẩu, chỉ cho mở một lần hoặc gửi khóa riêng | [Chia sẻ Locker](sharing.html) |
| Gửi thứ gì đó tới điện thoại hay máy tính xách tay ngay cạnh | [Truyền cục bộ](local-transfer.html) |
| Thiết lập, khôi phục hoặc chấm dứt quyền truy cập | [Truy cập](access.html) |
| Biết dịch vụ thấy được gì và không thấy gì | [Quyền riêng tư](privacy.html) và [Bảo mật](security.html) |
| Tự chạy Locker của mình | [Tự lưu trữ](self-hosting.html) |

## Điều làm Locker khác biệt

- **Mã hóa trên thiết bị của bạn.** Locker dùng AES-256-GCM trong trình duyệt. Trong liên kết tiêu chuẩn, khóa nằm sau `#`, và trình duyệt không gửi phần này lên máy chủ. Các cách chia sẻ khác giữ bí mật riêng.
- **Không cần đăng ký.** Mở Locker không bao giờ cần tài khoản. Ở nơi cần quyền truy cập để tạo Locker, hãy dùng lời mời dùng một lần và bốn từ hoặc biểu tượng cảm xúc truy cập. Không email, không mật khẩu.
- **Tạm thời.** Mọi Locker đều hết hạn. Chọn thời điểm, hoặc chỉ cho phép mở một lần.
- **Thân thiện với điện thoại.** Locker được thiết kế cho màn hình cảm ứng, bàn phím và trình đọc màn hình. Chọn trong 17 ngôn ngữ.
- **Phần mềm tự do.** Locker là phần mềm tự do và nguồn mở 100% (FLOSS), cấp phép theo GNU AGPL phiên bản 3 trở lên. Ai cũng có thể xem, chạy và kiểm chứng mã.

## Quyền truy cập không phải quyền mở tệp

Quyền truy cập cho phép bạn **tạo** Locker. Nó không bao giờ mở tệp. Mỗi Locker mở bằng liên kết của chính nó cùng khóa riêng hoặc cụm mật khẩu mà nó yêu cầu. Xem [Bảo mật](security.html#access-is-not-file-access).
