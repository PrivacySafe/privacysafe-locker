<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Tiện ích trình duyệt
description: Gửi và mở Locker từ thanh công cụ trình duyệt bằng cùng mã tiện ích đã cài đặt.

Tiện ích là tùy chọn. Bạn có thể làm mọi thứ trên trang Locker. Tiện ích có một ưu điểm: nó chạy mã đã cài đặt của riêng nó. Thay đổi trên trang không thể thay đổi cách nó mã hóa. Bạn vẫn cần tin tưởng mã của nó và các bản cập nhật từ cửa hàng trình duyệt.

## Kết nối

1. Nhấp biểu tượng PrivacySafe Locker trên thanh công cụ.
2. Nhập địa chỉ Locker của bạn (HTTPS, hoặc .onion trên Tor) và chọn **{{ui:exConnect}}**. Trình duyệt chỉ xin quyền cho máy chủ đó.
3. Nếu máy chủ yêu cầu quyền truy cập, nhập mã truy cập và từ hoặc biểu tượng cảm xúc truy cập. Thiết lập lời mời mới trên trang trước.

## Gửi và mở

Tiện ích gửi tệp gốc mà không xóa các chi tiết ảnh bị ẩn. Để Locker thử xóa chúng, hãy gửi ảnh từ trang web.

Chuyển giữa hai tác vụ bằng các nút ở trên cùng:

- **{{ui:exCreate}}:** Viết ghi chú hoặc chọn tệp, rồi chọn **{{ui:exEncryptUpload}}**. Thời hạn và giới hạn số lần mở hiển thị cạnh **{{ui:change}}**, nơi bạn có thể thay đổi. Sao chép liên kết đầy đủ.
- **{{ui:exOpenTitle}}:** Dán liên kết đầy đủ và chọn **{{ui:exDecrypt}}**. Sau đó chọn **Lưu** hoặc **{{ui:exDiscard}}**.

Đóng cửa sổ bật lên trong lúc chuyển và mở lại để theo dõi tiến độ.

Thẻ liên hệ chỉ dùng được trên trang web. Tiện ích không tạo được thẻ liên hệ, và khi mở một thẻ liên hệ, tiện ích lưu nó thành tệp dữ liệu thay vì hiển thị, không kèm liên kết, phương thức thanh toán hay cảnh báo thanh toán. Hãy mở liên kết thẻ liên hệ trên trang web.

## Gửi từ bất kỳ trang nào

Nhấp chuột phải vào văn bản đã chọn, một liên kết hoặc một trang và chọn **{{ui:exMenuSend}}**. Locker đặt văn bản hoặc địa chỉ liên kết vào ô ghi chú. Xem lại, rồi mã hóa và chia sẻ. Tiện ích chỉ nhận thứ bạn nhấp chuột phải, và chỉ khi bạn chọn thao tác này. Nó giữ thông tin đó trong bộ nhớ phiên do trình duyệt quản lý cho đến khi Locker mở ra hoặc sau năm phút. Tiện ích không thể tự đọc các trang khác.

## Quyền riêng tư

Tiện ích yêu cầu bộ nhớ, một trang nền, menu chuột phải, cảnh báo hết hạn cục bộ và quyền cho từng máy chủ mà nó kết nối. Nó không có tập lệnh nội dung và không thể thấy các thẻ khác. Nó chỉ gửi dữ liệu đến Locker bạn đã chọn. Trình duyệt giữ phiên tải lên trong bộ nhớ phiên. Liên kết chia sẻ gần nhất hết hạn sau năm phút. Locker cũng xóa nó khi bạn bắt đầu lượt tải lên khác, ngắt kết nối hoặc đóng trình duyệt.

Dùng tiện ích bằng cùng 17 ngôn ngữ có trên trang web.
