<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Điểm mạnh trong cách tiếp cận của Locker
description: Thiết kế của Locker bảo vệ tệp như thế nào khi năng lực tính toán và tấn công mật mã ngày càng mạnh.

Locker được thiết kế để bảo vệ tệp đã lưu trước những tiến bộ trong điện toán, kể cả học máy và máy tính lượng tử tương lai.

## Khóa luôn ở bên bạn

Locker mã hóa tệp và ghi chú trên thiết bị của bạn trước khi tải lên. Trong liên kết tiêu chuẩn, khóa nằm sau `#` và không bao giờ đến máy chủ. Máy chủ không thể giải mã nội dung đã lưu, kể cả khi ai đó lấy được bản sao của nó. Xem [Máy chủ giữ gì](what-the-server-keeps.html).

## Không có gì để phân tích thừa số phá vỡ

Các cuộc tấn công vào RSA đang nhanh hơn. Vào tháng 9 năm 2026, một trợ lý AI đã điều phối tối đa 2.048 GPU để phân tích thừa số RSA-896, một số thử thách 270 chữ số. Điều này xảy ra 16 ngày sau kỷ lục trước đó, kỷ lục đã khép lại khoảng trống sáu năm. Không kết quả nào đe dọa khóa 2048 bit hay dùng thuật toán mới. Nhưng chúng cho thấy AI có thể làm giảm chi phí của các tấn công hiện có như thế nào.

Locker không dùng RSA để mã hóa tệp. Tệp, ghi chú và bảo vệ truy cập dùng AES-256-GCM, HKDF, PBKDF2 và SHA-2. Phân tích thừa số nhanh hơn không trực tiếp phá các cơ chế bảo vệ đối xứng này.

## Sẵn sàng cho máy tính lượng tử

- **Thuật toán Shor** có thể phá RSA và đường cong elliptic. Locker không dùng cả hai cho khóa tệp.
- **Thuật toán Grover** giảm độ mạnh hiệu quả của khóa đối xứng khoảng một nửa. Khóa 256 bit giữ được khoảng 128 bit, vượt xa mọi tấn công thực tế.
- **Kết nối** dùng HTTPS. AES-256-GCM mã hóa tệp trên thiết bị của bạn trước khi chúng được gửi đi. Việc bảo vệ nội dung không phụ thuộc vào trao đổi khóa của kết nối.

Xem [Kháng lượng tử](quantum.html) để biết chi tiết. Giống phần còn lại của web, Locker vẫn dùng chứng chỉ và chữ ký phần mềm dựa trên RSA hoặc đường cong elliptic cho đến khi có phiên bản kháng lượng tử. Trình cài đặt luôn giữ chúng được cập nhật. Kháng lượng tử, không phải miễn nhiễm lượng tử.
