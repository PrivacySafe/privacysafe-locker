<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Mô hình mối đe dọa
description: Locker bảo vệ bạn trước ai, họ có thể thấy gì và sự bảo vệ dừng ở đâu.

Hiểu Locker bảo vệ bạn trước ai và giới hạn của sự bảo vệ đó.

## Người theo dõi mạng

Bao gồm nhà cung cấp internet, đơn vị vận hành Wi-Fi và bất kỳ ai giám sát mạng. **Họ có thể thấy** bạn dùng một máy chủ Locker và lượng dữ liệu được truyền xấp xỉ bao nhiêu. Nhờ HTTPS và mã hóa trên thiết bị, **họ không thể thấy** bạn chia sẻ gì. Khóa liên kết không bao giờ đến máy chủ. Tor có thể giấu điểm đến khỏi người quan sát cục bộ.

## Người vận hành máy chủ, hoặc kẻ đột nhập máy chủ

**Họ có thể thấy** các Locker đã mã hóa, kích thước mã hóa chính xác, thời điểm hết hạn và số lần mở. Trong lúc xử lý yêu cầu, họ cũng có thể thấy địa chỉ IP và thời gian. Không có hồ sơ nào trên ổ đĩa liên kết mã truy cập với Locker. Họ có thể xóa Locker hoặc từ chối phục vụ, nhưng không thể giải mã nội dung khi không có khóa. **Giới hạn:** Đơn vị vận hành kiểm soát JavaScript gửi tới trình duyệt của bạn, và có thể thay đổi nó ở lần truy cập sau. Tiện ích đã cài và mã nguồn công khai giúp giảm rủi ro này. Không ứng dụng web nào loại bỏ hoàn toàn rủi ro đó.

## Chuyển Nearby

Thiết bị ghép nối qua mã QR thay vì qua máy chủ. Sau khi ghép nối, thiết bị kia có thể thấy địa chỉ mạng, tên tệp và kích thước của bạn. Mạng có thể thấy thời điểm và kích thước. Giữ kín mã ghép nối. VPN có thể không giấu được mọi địa chỉ. Nearby không phải là phương thức truyền qua Tor hay I2P. Hãy dùng Tor hoặc mã camera nếu điều này quan trọng với bạn.

## Nhà cung cấp lưu trữ

Nhà cung cấp lưu trữ thấy những gì đơn vị vận hành máy chủ thấy, cộng với mọi nhật ký mạng mà họ giữ. Locker tắt nhật ký truy cập trong cài đặt máy chủ web của nó. Hãy kiểm tra riêng cài đặt của nhà cung cấp lưu trữ.

## Trang web cấp quyền truy cập

Một trang cấp quyền truy cập, như cửa hàng Ivy Cyber hoặc trang dùng plugin WordPress, có thể tạo lời mời. Nó chỉ có thể kiểm tra, đổi cấp độ hoặc kết thúc quyền truy cập do chính nó tạo. Nó giữ hồ sơ riêng. Nó **không thể** tải lên, mở, liệt kê hay xóa Locker, hay thấy liên kết hoặc khóa. Xem [Plugin WordPress](wordpress-plugin.html).

## Người biết thông tin truy cập của bạn

Ai có mã truy cập và từ hoặc biểu tượng cảm xúc truy cập của bạn có thể dùng hạn mức của bạn để tạo Locker. Họ **không thể** mở bất kỳ Locker nào bằng quyền truy cập đó. Kết thúc quyền truy cập bằng mã thu hồi, dùng cụm từ khôi phục để chọn từ hoặc biểu tượng cảm xúc truy cập mới, hoặc liên hệ bộ phận hỗ trợ kèm mã truy cập.

## Người có liên kết của một Locker

**Với liên kết tiêu chuẩn, họ có thể** mở Locker đó vì liên kết chứa khóa. Các chế độ khác yêu cầu thêm cụm mật khẩu hoặc khóa riêng. Chỉ chia sẻ liên kết với người nhận. Hãy cân nhắc giới hạn số lần mở hoặc xem một lần. Họ **không thể** dùng liên kết để mở bất kỳ Locker nào khác.

## Người có liên kết chỉ dùng cụm mật khẩu

**Họ có thể** tải dữ liệu đã mã hóa xuống và đoán cụm mật khẩu ngoại tuyến. scrypt làm mỗi lần đoán tốn kém. Từ tám từ được tạo tự động trở lên (88 bit với tám từ) khiến việc đoán không khả thi. Chỉ bốn từ thì không.

## Người ngồi cạnh bạn

**Họ có thể thấy** màn hình của bạn. Locker ẩn khóa, mã QR và cụm mật khẩu cho đến khi bạn hiện chúng, và ẩn lại khi bạn chuyển ứng dụng. Trong Nearby, hãy so sánh trực tiếp cả tám biểu tượng cảm xúc trên cả hai màn hình. Việc khớp không chứng minh người kia là ai.

## Người có thiết bị của bạn

Locker không lưu nội dung hay khóa tệp. Trình duyệt và hệ điều hành có thể giữ dữ liệu riêng của chúng. Thiết bị của bạn giữ một khóa chỉ dùng để xóa cho các Locker nó tạo, và mã truy cập nếu bạn chọn ghi nhớ.

## Người tải lên thứ độc hại

Máy chủ không thể đọc nội dung Locker. Tệp có thể chạy mã chỉ được tải xuống và hiển thị cảnh báo. Ai cũng có thể báo cáo một Locker trên trang báo cáo lạm dụng của đơn vị vận hành bằng mã của nó. Mã không thể mở Locker.

## Ngoài mô hình

Sự bảo vệ không bao gồm phần mềm độc hại, trình duyệt bị xâm nhập, việc hệ thống giữ lại dữ liệu hay chụp màn hình có đặc quyền. Người nhận có thể lưu những gì bạn gửi. Đó là một phần của việc chia sẻ.
