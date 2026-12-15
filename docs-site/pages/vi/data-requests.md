<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Yêu cầu dữ liệu
description: Đơn vị vận hành Locker có thể nói gì về yêu cầu dữ liệu và cần kiểm tra những hồ sơ nào khác.

Đây là tài liệu thông tin kỹ thuật, không phải tư vấn pháp lý. Hãy kiểm tra mọi hồ sơ bạn kiểm soát trước khi trả lời một yêu cầu. Không bao giờ xóa thứ mà luật pháp yêu cầu bạn giữ.

## Một tuyên bố bạn có thể điều chỉnh

Đối chiếu tuyên bố này với bản cài đặt của bạn trước khi dùng. Nó mô tả hồ sơ của ứng dụng. Máy chủ web, nhà cung cấp lưu trữ, bản sao lưu và cửa hàng có thể giữ hồ sơ khác.

> PrivacySafe Locker mã hóa nội dung tệp trong trình duyệt của người gửi. Trong liên kết tiêu chuẩn, bí mật giải mã nằm sau `#`. Trình duyệt không gửi phần này trong yêu cầu web. Các chế độ khác yêu cầu một khóa riêng hoặc cụm mật khẩu. Máy chủ không bao giờ nhận các bí mật này và không thể giải mã tệp đã lưu. Locker không có tài khoản. Nó không thu thập hay lưu tên, địa chỉ email, số điện thoại, tên người dùng, mật khẩu hay thông tin thanh toán. Ở nơi cần quyền truy cập để tạo Locker, một lời mời dùng một lần sẽ thiết lập quyền đó, và từ hoặc biểu tượng cảm xúc truy cập sẽ mở nó. Chúng tôi chỉ giữ một ID ngẫu nhiên, gói, dữ liệu xác minh được niêm phong và số dư tải lên. Quyền truy cập không hết hạn, và quyền truy cập đã kết thúc sẽ bị xóa hoàn toàn. Ứng dụng không giữ bất kỳ hồ sơ nào liên kết một tệp đã lưu với quyền truy cập đã tạo ra nó. Nó không lưu địa chỉ IP hay nhật ký tải lên. Tệp mã hóa tự động bị xóa khi hết hạn.

## Những gì có thể tồn tại

- Các Locker đã mã hóa chưa hết hạn, kèm kích thước, thời hạn và số lần mở còn lại.
- Hồ sơ theo từng quyền truy cập (xem [Quyền riêng tư](privacy.html)) và mã băm của các lời mời chưa dùng.
- Nơi dùng plugin WordPress: dấu vân tay có khóa của các tham chiếu quản lý, bị xóa cùng mỗi quyền truy cập; các yêu cầu của plugin không bao giờ được lưu (xem [Máy chủ giữ gì](what-the-server-keeps.html)).

## Tìm cả ở nơi khác

Hãy kiểm tra cả nhật ký máy chủ web và proxy (đã tắt trong các mẫu đi kèm), hồ sơ lưu trữ, bản sao lưu, lịch sử shell và thư từ của bạn. Ví dụ, bạn có thể có ghi chép về cách đã chia sẻ một lời mời. Trang cấp quyền truy cập, như trang dùng plugin WordPress, giữ hồ sơ riêng về việc ai đang có quyền truy cập. Locker không giữ bất kỳ hồ sơ nào trong số này.
