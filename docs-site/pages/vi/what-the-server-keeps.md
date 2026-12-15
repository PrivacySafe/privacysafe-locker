<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Máy chủ giữ gì
description: Tìm hiểu Locker giữ những hồ sơ nào, trong bao lâu và những gì nó không bao giờ ghi lại.

Quy tắc đầu tiên của Locker rất đơn giản: **thông tin không bao giờ được thu thập thì không thể bị mất, bị đánh cắp hay bị giao nộp.** Thay vì ẩn danh hóa hay mã hóa những hồ sơ không cần thiết về bạn, Locker không tạo ra chúng ngay từ đầu. Tệp của bạn được mã hóa trên thiết bị của bạn. Máy chủ chỉ giữ những gì cần để chuyển giao và xóa chúng.

## Không bao giờ nhận, hoặc không bao giờ giữ

Máy chủ không bao giờ nhận tên tệp dạng văn bản thường, nội dung tệp, khóa hay cụm mật khẩu. Chúng được mã hóa hoặc giữ sau `#` trong liên kết, và trình duyệt không gửi phần này lên máy chủ. Locker không hỏi tên, địa chỉ email hay số điện thoại. Nó không có tài khoản hay hồ sơ cá nhân, và không giữ lịch sử tải lên hay tải xuống. Nó không lưu địa chỉ IP hay thông tin trình duyệt. Nó không giữ hồ sơ nào liên kết mã truy cập với các Locker bạn đã tạo.

## Giữ gì, và trong bao lâu

- **Locker đã mã hóa**, cho đến khi hết hạn (tối đa 14 ngày) hoặc lần mở cuối cùng được phép. Sau đó Locker xóa nó. Phần đệm giấu kích thước gốc chính xác.
- **Thời hạn và số lần mở của nó**, bị xóa cùng Locker.
- **Một dấu chống dùng lại** cho mỗi ID, đến hết ngày tải lên.
- **Bộ đếm tốc độ**, chỉ giữ trong bộ nhớ dưới dạng dấu vân tay có khóa thay đổi mỗi giờ. Chúng không bao giờ được ghi xuống ổ đĩa.
- **Hồ sơ truy cập**, chỉ khi cần truy cập: một mã định danh ngẫu nhiên, gói, hạn mức tải lên hiện tại (không phải lịch sử tải lên) và dữ liệu kiểm tra đã niêm phong cho Từ hoặc Emoji truy cập của bạn. Bị xóa khi quyền truy cập kết thúc. Không có gì trong đó nêu tên bạn hay liên kết chúng với các Locker của bạn.
- **Hồ sơ cấp phát** (cho quyền truy cập tạo qua plugin WordPress): dấu vân tay có khóa của tham chiếu quản lý quyền truy cập, bị xóa khi quyền truy cập kết thúc. Yêu cầu chỉ được chấp nhận trong vài phút và không bao giờ được ghi xuống ổ đĩa.
- **Dấu vân tay thu hồi và khôi phục:** dấu vân tay một chiều có khóa, không thể chuyển ngược lại thành mã của bạn. Chúng bị xóa khi quyền truy cập kết thúc.

## Không có nhật ký yêu cầu

Máy chủ không ghi nhật ký địa chỉ yêu cầu, ID, token hay thông tin trình duyệt. Cài đặt nginx đi kèm tắt nhật ký truy cập, bộ nhớ đệm proxy và bộ đệm proxy. Đơn vị dịch vụ loại bỏ đầu ra của máy chủ và tắt core dump cùng swap cho dịch vụ. Lệnh quản trị chỉ thay đổi trạng thái hiện tại và không giữ lịch sử.

## Những gì nằm ngoài Locker

Máy chủ thấy các kết nối trong lúc xử lý yêu cầu. Mạng, nhà cung cấp lưu trữ, bản sao lưu, ảnh chụp nhanh, DNS và người quan sát mạng nằm ngoài Locker. Tor hoặc một VPN đáng tin có thể giảm mức lộ diện trên mạng. Thời gian tạo và sửa đổi tệp có thể còn lại trên ổ đĩa của máy chủ.

Để xem danh sách chi tiết các hồ sơ và kết nối, hãy xem [Danh mục dữ liệu](https://github.com/PrivacySafe/privacysafe-locker/blob/main/docs/DATA_INVENTORY.md) và [Danh mục kết nối mạng](https://github.com/PrivacySafe/privacysafe-locker/blob/main/docs/NETWORK_INVENTORY.md).
