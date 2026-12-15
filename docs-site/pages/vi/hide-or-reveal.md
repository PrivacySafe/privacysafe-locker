<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Ẩn hoặc hiện
menu: Ẩn hoặc hiện
description: Ẩn một thông điệp đã mã hóa trong ảnh hay văn bản, hiện nó ra, hoặc kiểm tra nội dung ẩn. Beta; tất cả trên thiết bị của bạn.

**{{ui:hrTitle}}** giấu các tin nhắn mã hóa ngắn bên trong hình ảnh hoặc văn bản thuần. Đây là tính năng beta trong **{{ui:makeSecret}}**, có nhãn **{{ui:hrBeta}}**, trừ khi đơn vị vận hành tắt nó. Không có gì rời khỏi thiết bị của bạn.

Locker mã hóa tin nhắn trước khi giấu. Ai tìm thấy dữ liệu bị giấu vẫn cần cụm mật khẩu hoặc khóa.

## Ẩn thông điệp trong ảnh

Chọn ảnh PNG hoặc JPEG. Locker từ chối các định dạng khác, tệp hỏng và PNG có màu trong suốt trước khi giải mã chúng. Viết tin nhắn, chọn cách bảo vệ, rồi chọn **{{ui:hrHideBtn}}**. Locker kiểm tra kết quả trước khi bạn chọn **{{ui:hrSave}}**. Tệp PNG mới không chứa thông tin camera hay siêu dữ liệu vị trí. Ảnh gốc của bạn không thay đổi.

Lối tắt: **{{ui:hrShortcutLink}}** (màn hình hoàn tất), **{{ui:hrShortcutPhoto}}** (ảnh bạn đang gửi), **{{ui:hrShortcutSecret}}** (bí mật đã tạo, trong **{{ui:more}}**), **{{ui:hrHideText}}** (bên dưới ghi chú).

Gửi ảnh **dưới dạng tệp**. Chuyển đổi, đổi kích thước, chỉnh sửa, chụp màn hình hoặc đăng lên hầu hết mạng xã hội đều phá hủy tin nhắn bị giấu.

## Chọn cách bảo vệ

- **{{ui:hrPassMode}}:** mặc định bốn từ. Ai đó có thể thử đoán chúng ngoại tuyến, nên chỉ dùng chế độ này cho tin nhắn ít rủi ro.
- **{{ui:hrKeyMode}}:** một khóa ngẫu nhiên 256 bit. Gửi khóa riêng, không bao giờ kèm theo ảnh hay văn bản.

## Hiện thông điệp ẩn

Chọn **{{ui:hrReveal}}**, rồi chọn ảnh hoặc văn bản. Nhập cụm mật khẩu hoặc khóa. Locker hiển thị liên kết dưới dạng văn bản thuần thay vì liên kết có thể nhấp. Nếu có gì sai, nó chỉ nói rằng không tìm thấy gì.

## Ẩn thông điệp trong văn bản

Nhập văn bản hiển thị và tin nhắn cần giấu. Chọn **{{ui:hrHideBtn}}**. Locker thêm các ký tự vô hình mà không thay đổi văn bản hiển thị. Một số ứng dụng xóa các ký tự này và phá hủy tin nhắn.

## Kiểm tra ảnh hoặc văn bản

**{{ui:hrInspect}}** tìm ký tự vô hình trong văn bản, và chi tiết ẩn hoặc dữ liệu thừa trong ảnh. Kết quả trống không chứng minh rằng không có gì bị giấu.

## Điều nó không phải

- **Không phải là không thể phát hiện.** Phân tích thường làm lộ dữ liệu bị giấu. Mã hóa giữ cho tin nhắn được riêng tư.
- **Không mạnh hơn bí mật của nó.** Chọn **{{ui:hrKeyMode}}** cho tin nhắn nhạy cảm.
- **Không dành cho tệp.** Ảnh chứa được tối đa 16.337 byte, ảnh nhỏ hơn thì ít hơn. Văn bản chứa được tối đa 465 byte. Ký tự ngoài bảng chữ Latin cơ bản dùng nhiều hơn một byte mỗi ký tự. Hãy dùng Locker cho tệp.
- **Kiểm tra không phải là bảo đảm.** Locker báo cáo mọi thứ nó không thể kiểm tra vì kích thước hoặc định dạng. Kết quả trống không bao giờ chứng minh rằng không có gì bị giấu. Việc kiểm tra không xóa nội dung bị giấu.

Nhà phát triển: xem STEGANOGRAPHY_FORMAT.md.
