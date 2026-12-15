<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Cách Locker hoạt động
description: Tìm hiểu cách Locker mã hóa, chuyển giao và xóa nội dung của bạn, và mỗi phần của dịch vụ có thể thấy gì.

| Phần | Ở đâu | Làm gì | Không bao giờ thấy |
|---|---|---|---|
| **Trình duyệt của bạn** (hoặc tiện ích) | Thiết bị của bạn | Tạo khóa, mã hóa, giải mã, xóa thông tin ảnh | Không gì rời khỏi nó mà chưa mã hóa |
| **Dịch vụ cấp quyền** (khi cần quyền truy cập) | Dịch vụ | Kiểm tra mã truy cập và hạn mức, ký token tải lên đã làm mù | Locker, khóa, nội dung của bạn, các token nó đã ký |
| **Dịch vụ lưu trữ** | Dịch vụ | Nhận các lần tải lên kèm token ẩn danh, lưu Locker đã mã hóa, đếm lượt mở, xóa chúng | Mã truy cập, khóa, cụm mật khẩu, tên tệp, nội dung của bạn |
| **Dịch vụ dữ liệu thị trường** (tùy chọn) | Dịch vụ | Lấy cùng một bộ giá công khai cho mọi người theo lịch cố định | Bất cứ điều gì về bạn hay các khoản thanh toán của bạn |
| **Người nhận** | Thiết bị của họ | Mở liên kết và giải mã | Bất cứ thứ gì bạn không gửi |

## Vòng đời của một Locker

### 1. Bạn chọn thứ cần chia sẻ

Chọn tệp, ảnh, ghi chú, bản ghi hoặc danh thiếp. Trước tiên, ngay trên thiết bị của bạn, Locker xóa các chi tiết ảnh ẩn được hỗ trợ, như vị trí. Nếu không xóa được, nó sẽ hỏi bạn trước khi gửi bản gốc.

### 2. Thiết bị tạo khóa

Locker tạo một **bí mật ngẫu nhiên 256 bit mới** cho mỗi Locker. Bí mật này không chứa gì về bạn hay mã truy cập của bạn.

### 3. Thiết bị mã hóa

Từ bí mật tạo ra một **ID công khai** (tên của Locker trên máy chủ) và một **khóa tệp**. Locker đệm tệp để giấu kích thước chính xác và mã hóa nó bằng AES-256-GCM, kể cả tên và loại tệp. Xem [Cách mã hóa hoạt động](encryption.html).

### 4. Chỉ dữ liệu đã mã hóa được tải lên

Locker chỉ tải lên ID, dữ liệu đã mã hóa và các cài đặt hết hạn, số lần mở và liên kết ngắn. Máy chủ từ chối mọi lượt tải lên có chứa khóa, cụm mật khẩu hoặc tên tệp. Ở nơi cần quyền truy cập, thiết bị của bạn trước tiên lấy một token tải lên ẩn danh từ dịch vụ cấp quyền và tải lên bằng token đó thay cho mã truy cập.

### 5. Bạn chia sẻ liên kết

Trong liên kết tiêu chuẩn, khóa nằm sau `#`. Trình duyệt không gửi phần này lên máy chủ. Locker chỉ dùng cụm mật khẩu hoặc dùng khóa riêng cũng cần bí mật còn lại.

### 6. Họ mở nó

Trình duyệt của người nhận tải dữ liệu đã mã hóa xuống, kiểm tra và giải mã nó trên thiết bị của họ.

### 7. Nó bị xóa

Locker xóa dữ liệu khi hết hạn hoặc sau lần mở cuối cùng được phép. Không có thùng rác hay bản sao lưu trong ứng dụng.

## Người vận hành máy chủ làm được gì

Đơn vị vận hành có thể thấy các Locker đã mã hóa, kích thước làm tròn và thời điểm hết hạn của chúng, và có thể xóa chúng. Họ không thể đọc nội dung hay tìm thấy hồ sơ đã lưu về người tạo hoặc mã truy cập đã dùng. Xem [Cam kết của chúng tôi](promises.html) và [Mô hình mối đe dọa](threat-model.html).
