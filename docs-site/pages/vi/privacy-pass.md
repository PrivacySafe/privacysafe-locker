<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Cấp quyền tải lên ẩn danh
description: Cách Locker cấp quyền tải lên mà thông tin truy cập của bạn không bao giờ đi kèm các tệp đã mã hóa.

Ở nơi tạo Locker cần quyền truy cập, Locker dùng cấp quyền tải lên ẩn danh. Thông tin truy cập của bạn không bao giờ đi kèm các tệp đã mã hóa: một dịch vụ kiểm tra quyền truy cập, và một dịch vụ riêng lưu các Locker của bạn.

## Cách hoạt động

- **Nhận token:** Thiết bị của bạn chứng minh quyền truy cập với dịch vụ cấp quyền. Dịch vụ này kiểm tra hạn mức, trừ vào đó và ký một token cho một lần tải lên. Chữ ký là chữ ký mù: dịch vụ cấp quyền không bao giờ thấy token mà nó đã ký.
- **Tải lên:** Thiết bị tải Locker đã mã hóa lên kèm token đó. Dịch vụ lưu trữ kiểm tra token và chỉ chấp nhận một lần. Mã truy cập, phiên và các thông tin truy cập khác của bạn không bao giờ đến được dịch vụ này.
- **Ai cũng như nhau:** Mọi người nhận token thuộc cùng vài hạng kích thước, ký bằng cùng các khóa, thay đổi mỗi năm phút. Một token không cho biết nó thuộc về ai.
- **Không có gì liên kết chúng:** Locker không ghi lại token nào đã đưa cho ai hay lần tải lên nào đã dùng nó. Token đã dùng chỉ được nhớ trong bộ nhớ cho đến khi năm phút của nó kết thúc.

## Nó bảo vệ gì và không bảo vệ gì

- **Nó bảo vệ việc một lần tải lên đến từ quyền truy cập nào.** Dịch vụ lưu các Locker của bạn không thể biết, và không có gì nó lưu liên kết quyền truy cập với tệp của bạn.
- **Nó không ẩn địa chỉ mạng hay thời điểm của bạn.** Máy chủ vẫn thấy các kết nối. Người theo dõi dịch vụ hoặc mạng của bạn có thể ghép một lần tải lên với token vừa được cấp ngay trước đó. Hãy dùng Tor để ẩn địa chỉ.
- **Không thể hủy từng token đã cấp.** Kết thúc quyền truy cập sẽ dừng ngay việc cấp token mới. Token đã cấp hết hạn trong vòng năm phút. Các Locker bạn đã chia sẻ không bị ảnh hưởng.
- **Nó cấp quyền tải lên; không mã hóa tệp của bạn.** Việc mã hóa tệp là riêng biệt và dùng các khóa tạo trên thiết bị của bạn. Chữ ký token dùng RSA 4096 bit, thứ mà một máy tính lượng tử lớn có thể phá. Điều đó chỉ cho phép tải lên vượt hạn mức, không bao giờ cho phép đọc tệp của bạn. Xem [Kháng lượng tử](quantum.html).

## Khi nào được dùng

Ở nơi tạo Locker cần quyền truy cập, mọi lần tải lên đều dùng nó. Không có cách dự phòng nào gửi quyền truy cập của bạn kèm lần tải lên: nếu Locker không lấy được token, việc tải lên sẽ dừng. Máy chủ không yêu cầu quyền truy cập thì không có gì để cấp quyền.

## Chi tiết kỹ thuật

Locker triển khai cấp quyền tải lên ẩn danh bằng các tiêu chuẩn Privacy Pass của IETF (RFC 9576, RFC 9577 và RFC 9578, với chữ ký RSA mù theo RFC 9474), dùng khóa 4096 bit và một bản triển khai đi kèm Locker. Vì khóa dài hơn, token của Locker không dùng được với phần mềm Privacy Pass khác. Xem thêm [Máy chủ giữ gì](what-the-server-keeps.html).
