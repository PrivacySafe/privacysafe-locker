<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Tạo Locker, từng màn hình
menu: Tạo Locker
description: Khám phá màn hình chính, bước khóa và màn hình hoàn tất.

Khám phá từng màn hình và các tùy chọn của nó. Để xem giới thiệu nhanh, hãy xem [Bắt đầu](get-started.html).

## Màn hình chính

| Ô | Chức năng |
|---|---|
| **{{ui:tileMemo}}** | Gõ hoặc dán ghi chú, hoặc thả tệp vào, rồi **{{ui:lockIt}}** |
| **{{ui:tileFile}}** | Bất kỳ tệp nào, tới kích thước trong **{{ui:settings}}** |
| **{{ui:recStart}}** | **{{ui:capVideo}}** hoặc **{{ui:capVoice}}** (và **{{ui:capPhoto}}** nơi được hỗ trợ) |
| **{{ui:tileContact}}** | Một danh thiếp |
| **{{ui:tileSecret}}** | Mật khẩu, cụm mật khẩu, mã và tổng kiểm ([Công cụ](tools.html)) |
| **{{ui:ltTitle}}** | Gửi tới thiết bị ngay cạnh ([Truyền cục bộ](local-transfer.html)) |

Bạn cũng có thể thả tệp vào trang hoặc chọn **{{ui:paste}}**. Dùng **{{ui:formattedMemo}}** cho tiêu đề, danh sách và xem trước. Locker không lưu bản nháp. Trình duyệt sẽ hỏi trước khi bạn rời khỏi công việc chưa gửi. Nếu máy chủ yêu cầu mã truy cập, bạn sẽ được yêu cầu mở quyền truy cập ([Truy cập](access.html)).

## Ghi âm và video

Dùng **{{ui:recStart}}** để ghi ghi chú giọng nói hoặc video trong trình duyệt. Chọn giọng trong lúc ghi. **{{ui:vcLower}}**, **{{ui:vcHigher}}** và **{{ui:vcRobot}}** ngụy trang giọng của bạn. **{{ui:vcRadio}}**, **{{ui:vcChipmunk}}**, **{{ui:vcGiant}}** và **{{ui:vcCave}}** để cho vui. Locker chỉ ghi giọng đã được biến đổi. Nếu không khởi động được tính năng ngụy trang, sẽ không có gì được ghi. Ngụy trang làm việc nhận ra khó hơn, nhưng không phải là không thể. Việc ghi dừng lại khi bạn chuyển ứng dụng.

## Bước khóa

Bạn sẽ thấy nội dung đã chọn và một bản tóm tắt nhanh. Chọn **{{ui:change}}** để xem mọi tùy chọn.

### Thời hạn

Chọn một khoảng thời gian, hoặc chọn **{{ui:loChoose}}** cho ngày giờ cụ thể (kèm **{{ui:loZone}}**). Mức tối đa của máy chủ được áp dụng.

### Số lần có thể mở

Cho phép mở không giới hạn hoặc đặt một con số trong mức tối đa của máy chủ. Một Locker không khả dụng có thể đã hết hạn, đạt giới hạn hoặc bị xóa. Nó không bao giờ tiết lộ ai đã mở nó.

### Xem một lần

**{{ui:loViewOnce}}** mở một lần rồi tự xóa. Bạn cũng có thể chọn 2, 3, 5 hoặc 10 lần mở.

### Liên kết ngắn

**{{ui:loShort}}** tạo liên kết ngắn hơn. Khóa vẫn nằm sau `#`. Xem [Chia sẻ](sharing.html#short-links).

### Ẩn thông tin ảnh và tệp

**{{ui:loMetaPhoto}}** được bật theo mặc định. Nó xóa thông tin vị trí và camera khỏi ảnh được hỗ trợ. Nếu không thể, Locker sẽ hỏi trước khi gửi bản gốc, được mã hóa nguyên trạng. Hãy kiểm tra cả hình ảnh hiển thị.

### Thêm cụm mật khẩu

Với **{{ui:ppAdd}}**, người nhận cần cả liên kết *và* cụm mật khẩu. Tạo một cụm bằng **{{ui:ppNewWords}}** hoặc **{{ui:ppEmoji}}**. Chọn:

- **{{ui:ppModeBoth}}** (mạnh nhất), hoặc
- **{{ui:ppModeOnly}}** (liên kết không chứa khóa; hãy dùng cụm mật khẩu dài để chống đoán ngoại tuyến).

Chia sẻ cụm mật khẩu riêng. Locker không thể khôi phục nó.

Chọn **{{ui:lockIt}}**. Thiết bị của bạn mã hóa nội dung và chỉ tải lên dữ liệu đã mã hóa.

## Màn hình hoàn tất

- **Liên kết**, được ẩn cho đến khi bạn chọn **{{ui:spShow}}**. Chọn **{{ui:copy}}** để sao chép mà không hiện nó.
- **{{ui:sendIt}}** mở menu chia sẻ của điện thoại.
- **{{ui:shMoreWays}}**: **{{ui:qrBtn}}**, **{{ui:spSeparately}}** để chia sẻ liên kết và khóa qua các ứng dụng khác nhau, và tùy chọn giấu liên kết trong một ảnh.
- **{{ui:more}}**: **{{ui:mmPreview}}**, **{{ui:download}}**, **{{ui:deleteNow}}** và các tùy chọn khác.
- Thời điểm hết hạn và số lần mở còn lại.

Locker ẩn lại các bí mật khi bạn chuyển ứng dụng.

## Sau khi bạn rời đi

Thiết bị này giữ một khóa chỉ dùng để xóa, để sau này bạn có thể dùng **{{ui:deleteNow}}**. Chọn **{{ui:vwForgetBtn}}** để xóa hồ sơ này. Locker không giữ liên kết, khóa giải mã hay nội dung nào.
