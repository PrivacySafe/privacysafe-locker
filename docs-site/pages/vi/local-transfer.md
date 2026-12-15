<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Chuyển cục bộ
description: Gửi trực tiếp đến thiết bị ở gần, hoặc dùng mã camera mà không cần mạng.

Gửi trực tiếp đến thiết bị bên cạnh bạn. Không có gì đi qua máy chủ Locker. Chuyển cục bộ gửi tệp gốc, kể cả các chi tiết ảnh bị ẩn. Hãy tạo Locker để xóa trước siêu dữ liệu được hỗ trợ.

## Nearby

Nearby (beta) được bật theo mặc định ở nơi máy chủ cung cấp. Bạn có thể tắt nó trong Chuyển cục bộ nếu muốn. Bạn cần trình duyệt có trình đọc QR và hai thiết bị trên cùng mạng cục bộ.

1. Người gửi: chọn **{{ui:ltSend}}** và chọn tối đa 16 tệp (tổng 500 MB). Tạo mã ghép nối và chỉ cho người nhận xem.
2. Người nhận: chọn **{{ui:ltReceive}}**. Quét mọi mã ghép nối và cho người gửi xem mã phản hồi.
3. Người gửi: quét các phản hồi. So sánh trực tiếp cả tám biểu tượng cảm xúc. Chỉ xác nhận trên cả hai thiết bị nếu chúng khớp.
4. Chấp nhận hoặc từ chối từng tệp. Lưu các tệp đã chấp nhận bằng **{{ui:ltSave}}** hoặc vào thư mục bạn chọn.

Không có máy chủ chuyển tiếp, báo hiệu, STUN hay TURN nào tham gia. Giữ kín mã ghép nối, đừng chia sẻ hay ghi lại chúng. Thiết bị và mạng có thể thấy chi tiết kết nối, và VPN có thể không che được chúng. Nearby không dùng được qua địa chỉ onion. Locker không giữ lịch sử chuyển. Nếu không chọn thư mục, nó giữ tối đa 32 MB mỗi phiên trong bộ nhớ. Nó chỉ lưu tệp sau khi tệp vượt qua bước xác minh.

## Mã camera

Không cần mạng. Một màn hình hiển thị mã QR và thiết bị kia quét chúng. Locker phải đang mở trên cả hai thiết bị.

1. Người gửi: chọn **{{ui:ltSend}}**, chọn một tệp (tối đa 1 MB) hoặc gõ văn bản, rồi chọn **{{ui:ltStart}}**.
2. Chia sẻ riêng **bốn từ**. Chúng không bao giờ được đưa vào mã.
3. Người nhận: quét mọi mã, nhập các từ và lưu.

Mỗi mã đều được mã hóa. Cần các từ bí mật để mở một bản ghi. Bốn từ cho khoảng 44 bit độ mạnh, nên việc đoán ngoại tuyến tốn kém nhưng vẫn khả thi. Để bảo vệ mạnh hơn, hãy dùng chế độ bảo mật tăng cường và chia sẻ riêng mã QR của khóa ngẫu nhiên. Ai ghi lại được cả hai đều có thể mở tệp. Quét mã cần trình duyệt có trình đọc QR, như Chrome trên Android.
