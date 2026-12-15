<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: An toàn tệp
description: Tìm hiểu về xem trước tệp, tệp chỉ tải xuống, cảnh báo chương trình, tệp ngụy trang và macro.

Locker nhận mọi loại tệp. Vì người gửi chọn tên và loại, trình duyệt của người nhận kiểm tra chúng thay vì tin vào chúng. Mọi kiểm tra dưới đây diễn ra trên thiết bị người nhận sau khi giải mã. Không có gì được gửi đi, và máy chủ không biết thêm điều gì.

## Xem và tải xuống

- **{{ui:download}}** lưu tệp dưới dạng byte thông thường. Nó không thể mở thành một trang có quyền của Locker.
- **Xem trong trang** chỉ dành cho hình ảnh (trừ SVG), âm thanh, video và văn bản thuần.
- **Chỉ tải xuống:** SVG, trang web, PDF, tài liệu và mọi loại tệp khác. Locker không bao giờ xem trước PDF.

## Tên tệp

Locker xóa các ký tự vô hình và ký tự điều khiển hướng có thể che giấu tên thật của tệp. Nó cũng xóa ký tự điều khiển, dấu phân cách thư mục và tên thiết bị dành riêng. Một tên trông như kết thúc bằng `photo.jpg` nhưng thực ra kết thúc bằng `.exe` sẽ được hiển thị đúng như vậy. Locker hiển thị loại tệp riêng.

## Cảnh báo

- **Chương trình và tập lệnh** chỉ được tải xuống và hiển thị cảnh báo. Bao gồm chương trình và trình cài đặt cho Windows, macOS, GNU/Linux và Android, tập lệnh shell và PowerShell, macro Office, tiện ích cho trình duyệt và LibreOffice, và trang web đã lưu chạy tập lệnh từ ổ đĩa.
- **Nội dung không khớp với tên** sẽ hiển thị cảnh báo. Locker so sánh các byte đầu của tệp với tên của nó. Nó phát hiện các kiểu ngụy trang phổ biến, nhưng không phải mọi kiểu có thể. Ví dụ, nó có thể phát hiện tệp `.jpg` thực ra là chương trình Windows, hoặc tệp `.png` thực ra là trang web.
- **Tài liệu có macro** hiển thị cảnh báo. Locker kiểm tra mục lục của tệp để tìm tập lệnh OpenDocument và macro Office mà không mở hay chạy chúng. Những tệp này có thể mang tên tài liệu bình thường, nên chỉ xem tên là không đủ.

Chỉ mở những tệp như vậy nếu bạn tin người gửi.

## Định dạng mở

Locker cũng kiểm tra các định dạng mở và tự do: OpenDocument (văn bản, bảng tính, trình chiếu, bản vẽ và nhiều loại khác), EPUB, Ogg, FLAC, WebM, Matroska, WebP, AVIF, JPEG XL, PNG, SVG, OpenRaster, và tệp Krita, GIMP và Blender. Xem trước âm thanh và video tùy thuộc trình duyệt. **{{ui:download}}** cho phép bạn lưu bất kỳ định dạng nào trong số này.

## Báo cáo Locker

**{{ui:reportTitle}}** mở trang báo cáo lạm dụng của đơn vị vận hành trong thẻ mới (https://ivycyber.com/abuse cho Locker của Ivy Cyber). Trang này hiển thị mã Locker để bạn đưa vào báo cáo. Mã không thể mở Locker. Bản thân Locker không gửi hay lưu báo cáo. Đơn vị vận hành có thể dùng mã để dừng Locker.
