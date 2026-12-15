<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Bảo mật
description: Tìm hiểu cách Locker mã hóa dữ liệu, quyền truy cập làm được gì và bảo mật ứng dụng web dừng ở đâu.

## Mã hóa

- **Trên thiết bị của bạn:** Locker chia tệp thành các khối và mã hóa từng khối bằng **AES-256-GCM**. Liên kết tiêu chuẩn dẫn xuất khóa từ một bí mật 256 bit mới bằng **HKDF-SHA-512**. Các chế độ khác dẫn xuất khóa từ các bí mật mà chúng yêu cầu. Locker phát hiện việc can thiệp vào bất kỳ khối nào.
- **Cụm mật khẩu** dùng **scrypt** (128 MB mỗi lần đoán) trên thiết bị của bạn.
- **Kích thước:** Phần đệm giấu kích thước chính xác của tệp nhỏ.
- Máy chủ kiểm tra dữ liệu tải lên có đúng định dạng Locker mã hóa mong đợi. Nó không thể đọc nội dung bên trong vì không có khóa.

## Các lớp bảo vệ

Nhiều lớp độc lập bảo vệ tệp của bạn, từ khóa ngẫu nhiên trên thiết bị đến kết nối mạng. Sơ đồ dưới đây dùng màu xanh lá cho bảo vệ tệp, xanh dương cho hồ sơ máy chủ hạn chế, và cam cho truyền tải và kết nối.

## Quyền truy cập không phải quyền mở tệp

Bốn phần này luôn tách biệt:

| Thành phần | Có thể | Không bao giờ có thể |
|---|---|---|
| Plugin WordPress | Tạo lời mời; kiểm tra, đổi gói hoặc chấm dứt quyền truy cập do nó tạo | Tải lên, mở, liệt kê hay xóa Locker, xem liên kết hoặc khóa, hay xem quyền truy cập khác |
| Dịch vụ cấp quyền | Kiểm tra quyền truy cập và hạn mức, ký token tải lên đã làm mù | Thấy các lần tải lên, Locker hoặc các token nó đã ký |
| Dịch vụ lưu trữ | Nhận tải lên kèm token ẩn danh, lưu dữ liệu đã mã hóa | Nhận mã truy cập; nhận, tạo hoặc giữ khóa tệp; liên kết quyền truy cập với tệp |
| Trình duyệt của bạn | Tạo khóa, mã hóa và giải mã | Dùng quyền truy cập hay lời mời làm khóa |

Ai có địa chỉ của Locker đều có thể tải xuống dữ liệu **đã mã hóa** của nó. Nhưng để mở cần các bí mật của cách chia sẻ: khóa liên kết, khóa riêng hoặc cụm mật khẩu. Các bài kiểm thử thử mở Locker bằng token cấp phát bị đánh cắp, từ truy cập, lời mời, mã thu hồi và khóa của Locker khác. Không cách nào thành công.

## Kháng lượng tử

Xem [Kháng lượng tử](quantum.html) để biết chi tiết. Locker dùng mật mã đối xứng cho tệp đã lưu (AES-256, HKDF, scrypt và SHA-2). Khóa tệp không bao giờ dùng trao đổi khóa công khai. Thiết kế này giúp chống lại kiểu tấn công "thu thập bây giờ, giải mã sau" của máy tính lượng tử tương lai.

## Điều không ứng dụng web nào hứa được

- **Mã được cung cấp.** Đơn vị vận hành máy chủ kiểm soát JavaScript mà họ cung cấp, và có thể thay đổi nó để thu những gì bạn gõ ở các lần truy cập sau. Có thể kiểm tra mã nguồn công khai. [Tiện ích trình duyệt](extension.html) chạy mã đóng gói sẵn của riêng nó.
- **Người nhận** có thể giữ bản sao nội dung hoặc liên kết chia sẻ của bạn.
- **Thiết bị của bạn:** Phần mềm độc hại hoặc trình duyệt bị xâm nhập có thể thấy những gì bạn thấy.

## Báo cáo sự cố

Dùng khóa GPG đã công bố để báo cáo riêng các vấn đề bảo mật tới security@privacysafe.net.
