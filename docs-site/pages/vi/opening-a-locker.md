<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Mở Locker, từng màn hình
menu: Mở Locker
description: Tìm hiểu cách mở Locker, nhập cụm mật khẩu hoặc khóa, xem và tải tệp xuống, xử lý cảnh báo tệp và báo cáo Locker.

Bạn nhận được liên kết Locker? Mở nó trong bất kỳ trình duyệt hiện đại nào. Không cần tài khoản hay ứng dụng.

## Mở liên kết

Mở liên kết để thấy **{{ui:openBtn}}**. Trình duyệt không tải tệp mã hóa xuống cho đến khi bạn chọn nó. Bản xem trước trong trò chuyện không tính là một lần mở. Sau đó trình duyệt tải Locker xuống và giải mã trên thiết bị của bạn. Locker xóa khóa khỏi thanh địa chỉ khi mở.

## Nếu nó hỏi cụm mật khẩu

**{{ui:ppNeeded}}**: Hãy xin người gửi cụm mật khẩu. Nhập vào và chọn **{{ui:ppUnlock}}**. Locker kiểm tra nó trên thiết bị của bạn (**{{ui:ppChecking}}**). Chữ hoa hay chữ thường, khoảng trắng và dấu gạch nối đều không quan trọng. Locker mã hóa được tải xuống một lần, ở lần thử đầu tiên. Nếu cụm mật khẩu sai, Locker hiển thị **{{ui:ppWrong}}**. Các lần thử tiếp theo diễn ra trên thiết bị mà không tải xuống lại.

## Nếu nó hỏi khóa

**{{ui:spKeyNeeded}}** nghĩa là người gửi đã chia sẻ khóa riêng. Dán khóa hoặc liên kết đầy đủ. Locker kiểm tra khóa thuộc về Locker này trước khi tải bất cứ thứ gì xuống.

## Xem bên trong có gì

- **Ghi chú** hiển thị có định dạng. Chọn **{{ui:vwShowSource}}** trong **{{ui:more}}** để đọc văn bản gốc.
- **Hình ảnh** vừa với màn hình. **{{ui:vwActual}}** hiển thị mọi điểm ảnh. **{{ui:peRotate}}** xoay ảnh một phần tư vòng.
- **Ảnh động** dừng lại nếu bạn muốn giảm chuyển động. Chọn **{{ui:vwPlay}}** để phát.
- **Âm thanh và video** phát ngay tại đây nếu trình duyệt hỗ trợ định dạng.
- **PDF** được giải mã trên thiết bị. Tải xuống để dùng trình đọc PDF.
- **Danh thiếp** hiển thị tên, ảnh và thông tin liên hệ, kèm nút **{{ui:copy}}** và **{{ui:cardSave}}**.
- Các tệp khác hiển thị tên và kích thước. Chọn **{{ui:download}}** để lưu.

Chọn **{{ui:download}}** để lưu tệp đã giải mã vào thiết bị.

## Tệp có thể chạy mã

Chương trình, tập lệnh và tài liệu có macro chỉ được tải xuống và hiển thị cảnh báo. Locker cũng cảnh báo nếu nội dung tệp không khớp với tên, như một chương trình ngụy trang thành ảnh. Chỉ mở những tệp này nếu bạn tin người gửi.

## Lần mở cuối

Nếu đây là lần mở cuối cùng được phép, Locker hiển thị **{{ui:vnGone}}**.

## Nếu không mở được

**{{ui:cantOpen}}** Locker dùng cùng một thông báo cho mọi trường hợp, nên liên kết không tiết lộ gì về một Locker không còn tồn tại. Hãy xin người gửi liên kết mới.

## Báo cáo Locker

**{{ui:reportTitle}}** mở trang báo cáo lạm dụng của đơn vị vận hành trong thẻ mới. Sao chép mã Locker vào báo cáo. Bản thân Locker không gửi gì, và mã không thể mở nó. Đơn vị vận hành có thể vô hiệu hóa Locker bằng mã này.
