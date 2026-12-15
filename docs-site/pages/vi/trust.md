<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Bạn cần tin tưởng điều gì
description: Mã hóa bảo vệ gì, vì sao ứng dụng web cần sự tin tưởng và cách giảm bớt điều đó.

## Mã hóa bảo vệ gì

Locker mã hóa tệp trên thiết bị của bạn trước khi tải lên. Liên kết tiêu chuẩn mang khóa sau `#`, và trình duyệt không gửi phần này trong yêu cầu web. Các chế độ khác cần một khóa riêng hoặc cụm mật khẩu. Ai sao chép dữ liệu mã hóa đã lưu cũng không thể đọc nó nếu không có bí mật cần thiết.

## Điều duy nhất bạn vẫn phải tin

Mã hóa không thể bảo vệ bạn khỏi chính mã thực hiện nó. Trình duyệt tải mã của trang từ máy chủ mỗi lần bạn mở một Locker. Một máy chủ bị xâm nhập hoặc bị ép buộc có thể gửi cho một khách truy cập mã đã sửa đổi để làm lộ khóa của họ, mà không ai nhận ra. Điều này đúng với mọi công cụ mã hóa chạy như một trang web thông thường, không riêng Locker.

## Cách giảm bớt sự tin cậy đó

- **Dùng tiện ích trình duyệt.** Mã đã cài không thay đổi khi trang web thay đổi. Máy chủ không thể đánh tráo nó cho một lần truy cập. Xem [Tiện ích trình duyệt](extension.html).
- **Chạy Locker của riêng bạn.** Bạn kiểm soát máy chủ. Xem [Tự lưu trữ](self-hosting.html).
- **Kiểm tra mã.** Locker là phần mềm tự do và nguồn mở 100% (FLOSS), theo GNU AGPL phiên bản 3 trở lên. Ai cũng có thể so sánh mã nguồn công khai với mã mà máy chủ cung cấp. Mỗi bản phát hành đi kèm mã kiểm tra SHA-256 của các gói.
- **Dùng địa chỉ onion** ở nơi có sẵn. Nó tránh được tra cứu DNS công khai và tổ chức cấp chứng chỉ cho địa chỉ đó. Nhà cung cấp mạng chuyển lưu lượng đã mã hóa, nhưng không thấy bạn dùng máy chủ Locker nào.

## Locker làm gì về điều này

Một chính sách bảo mật nghiêm ngặt bảo vệ mọi trang. Nó chỉ chạy tập lệnh của chính Locker, không tải gì từ trang khác và không có mã nội tuyến. Điều này chặn nhiều kiểu tấn công chèn mã, nhưng không ngăn được máy chủ cố ý thay đổi tập lệnh của nó. Xem [Mô hình mối đe dọa](threat-model.html).
