<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Chia sẻ Locker
menu: Chia sẻ
description: Chọn cách chia sẻ Locker: liên kết, liên kết ngắn, mã QR, cụm mật khẩu, khóa riêng và xem một lần.

## Chia sẻ liên kết Locker

Một liên kết chia sẻ tiêu chuẩn trông như sau: `https://your-locker/#key`. Phần sau `#` là khóa. Trình duyệt không gửi nó lên máy chủ. Locker xóa nó khỏi thanh địa chỉ khi mở. **Bất kỳ ai có liên kết đầy đủ đều có thể mở Locker đó,** nên chỉ chia sẻ với người nhận mong muốn. Liên kết chỉ dùng cụm mật khẩu không chứa khóa.

## Liên kết ngắn

Liên kết ngắn được bật theo mặc định, trừ khi nhà vận hành đã tắt; bạn có thể tắt cho bất kỳ Locker nào. Liên kết ngắn chỉ mang khóa sau dấu `#` và dài khoảng một nửa liên kết đầy đủ. Máy chủ chỉ lưu mã định danh ngẫu nhiên của Locker và một giá trị suy ra từ khóa, không thể dùng để lấy lại khóa. Với **{{ui:spSeparately}}**, liên kết không có khóa trở thành một địa chỉ `/s/` ngắn.

## Mã QR

Trên màn hình hoàn tất, chọn **{{ui:shMoreWays}}** › **{{ui:qrBtn}}** để hiển thị liên kết dưới dạng mã QR. Mã sẽ bị làm mờ cho đến khi bạn chạm vào.

## Thêm cụm mật khẩu

Thêm bí mật thứ hai và gửi riêng, trực tiếp hoặc qua một ứng dụng khác. Ở bước khóa, mở **{{ui:more}}** và chọn:

- **Liên kết và cụm mật khẩu:** cần cả hai.
- **Chỉ cụm mật khẩu:** liên kết không chứa khóa. Ai có liên kết đều có thể tải Locker đã mã hóa xuống và đoán cụm mật khẩu ngoại tuyến. Hãy dùng 12 đến 24 từ được tạo tự động, hoặc dùng liên kết và cụm mật khẩu cho tệp nhạy cảm.

Locker dùng scrypt để làm chậm mỗi lần đoán. Nó không thể khôi phục cụm mật khẩu.

## Gửi khóa riêng

**{{ui:shMoreWays}}** › **{{ui:spSeparately}}** cho bạn một liên kết không kèm khóa và riêng khóa. Gửi chúng qua hai kênh khác nhau. Không phần nào tự mở được Locker.

## Dấu trang

Chọn **{{ui:bmAdd}}** để giữ một Locker trong tầm tay ở thẻ này mà chia sẻ lại, với Sao chép, Chia sẻ, mã QR và Xóa. Dấu trang không bao giờ được lưu ở đâu và biến mất khi bạn đóng hoặc tải lại thẻ. Để giữ lại, hãy mở danh sách dấu trang và chọn **{{ui:bmExport}}**: một tệp được mã hóa, bảo vệ bằng cụm mật khẩu, hoặc văn bản thường mà bất kỳ ai có tệp đều dùng được. **{{ui:bmImport}}** đưa chúng trở lại. Cả hai chỉ diễn ra trên thiết bị của bạn; không có gì được tải lên.

## Xem một lần và giới hạn số lần mở

Chọn **{{ui:loViewOnce}}** hoặc một giới hạn số lần mở khác. Một Locker không khả dụng có thể đã hết hạn, đạt giới hạn hoặc bị xóa. Locker không tiết lộ ai đã mở nó. Ở lần mở cuối, nó mời người nhận lưu một bản sao.

## Xóa Locker sớm

Mở Locker trên thiết bị đã tạo nó. Chọn **{{ui:vwDelete}}** trong **{{ui:more}}**. Chọn **{{ui:vwForgetBtn}}** để chỉ xóa hồ sơ dùng để xóa.

## Thẻ liên hệ

Chia sẻ tên, ảnh và thông tin liên hệ của bạn trong một Locker được mã hóa. Tệp xuất (mã QR, vCard, PDF và ảnh) **không được mã hóa**. Ngoại lệ là **{{ui:exEnc}}**: được bảo vệ bằng cụm mật khẩu, tạo trên thiết bị của bạn và mở lại bằng Nhập.
