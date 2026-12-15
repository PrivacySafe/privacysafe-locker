<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Quyền riêng tư
description: Máy chủ giữ gì, trình duyệt của bạn lưu gì và Locker giúp bảo vệ màn hình của bạn như thế nào.

Locker là **tạm thời**: mọi Locker đều hết hạn và bị xóa. Nó cũng là **không tri thức**: máy chủ giữ dữ liệu đã mã hóa mà không có các khóa cần để đọc chúng.

## Máy chủ giữ gì

- **Locker đã mã hóa** cho đến khi hết hạn, dưới ID ngẫu nhiên. Máy chủ giữ kích thước, thời hạn và số lần mở còn lại. ID có chứa ngày tải lên. Locker đã xóa để lại một dấu trống cho đến khi dọn dẹp ngày đó.
- **Với mỗi mã truy cập** (ở nơi cần): một ID ngẫu nhiên, gói, từ hoặc biểu tượng cảm xúc truy cập được niêm phong, số dư tải lên, và dấu vân tay một chiều có khóa của cụm từ khôi phục (nếu có) và mã thu hồi. Không ngày hết hạn, không lịch sử và không hồ sơ nào liên kết quyền truy cập với bất kỳ Locker nào. Quyền truy cập đã kết thúc bị xóa hoàn toàn.
- **Chỉ trong bộ nhớ:** bộ đếm tốc độ tạm thời theo từng địa chỉ, dùng dấu vân tay thay đổi mỗi giờ.
- **Liên kết ngắn** (mặc định bật): liên kết từ mã ngắn tới ID của Locker, không bao giờ tới khóa của nó.

Một số dấu thời gian của hệ thống tệp có thể còn lại.

## Những gì không bao giờ giữ

Ứng dụng không giữ tên, thông tin thanh toán, địa chỉ IP, thông tin trình duyệt, nhật ký tải lên và tải xuống, hay liên kết giữa mã truy cập và Locker. Ứng dụng được hỗ trợ không bao giờ gửi tên tệp, nội dung hay khóa. Máy chủ thấy chi tiết yêu cầu trong khi xử lý kết nối. Bạn vẫn cần tin tưởng cách ghi nhật ký của nhà cung cấp lưu trữ và mã mà máy chủ cung cấp. Để bảo vệ dịch vụ, một nguồn gửi yêu cầu ồ ạt có thể bị chặn trong một thời gian: bản ghi đó chỉ nằm trong bộ nhớ, kết thúc trong tối đa 24 giờ và không bao giờ được giữ làm nhật ký. Quản trị viên cũng có thể tự chặn địa chỉ, mạng và nhà mạng (ASN).

## Trình duyệt của bạn giữ gì

Trình duyệt của bạn giữ một khóa chỉ dùng để xóa cho các Locker tạo trên thiết bị này, và khóa đó không thể mở chúng. Nó cũng giữ ngôn ngữ và cài đặt, cùng mã truy cập nếu bạn chọn ghi nhớ. Phiên kéo dài khi thẻ còn mở. Locker không lưu nội dung, khóa tệp hay cụm mật khẩu. Tiện ích giữ các liên kết đã hoàn tất trong bộ nhớ phiên một thời gian ngắn. Trình duyệt và hệ điều hành có thể giữ dữ liệu riêng của chúng.

## Người ở gần

Locker ẩn khóa, mã QR và cụm mật khẩu cho đến khi bạn chọn **Hiện**. Nó ẩn lại chúng khi bạn chuyển ứng dụng. Sao chép chúng mà không cần hiện. **{{ui:ssLabel}}** ẩn mọi thứ khi bạn chuyển ứng dụng. Xem [Trợ lý AI và chụp màn hình](ai-assistants.html).

## Ngoài ứng dụng

Mạng, nhà cung cấp lưu trữ, proxy và bản sao lưu của bạn nằm ngoài Locker. Cài đặt nginx đi kèm tắt nhật ký truy cập và bộ nhớ đệm proxy. Tor hoặc VPN có thể giảm mức lộ diện trên mạng, nhưng không thể ngăn hoàn toàn việc phân tích lưu lượng. Nearby không phải là phương thức truyền qua Tor hay I2P. Cửa hàng Ivy Cyber giữ hồ sơ thanh toán riêng. Để bảo vệ quyền riêng tư, quyền truy cập và thanh toán được quản lý riêng. Thu hồi quyền truy cập không dừng thanh toán. Hãy liên hệ bộ phận hỗ trợ để dừng thanh toán hoặc xin quyền truy cập thay thế. Locker không bao giờ báo cho bộ phận hỗ trợ hay thanh toán khi quyền truy cập kết thúc. Xem [Yêu cầu dữ liệu](data-requests.html).
