<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Thuật ngữ
description: Các thuật ngữ chính mà Locker sử dụng.

| Thuật ngữ | Ý nghĩa |
|---|---|
| **Locker** | Thứ bạn đã chia sẻ (tệp, ghi chú hoặc danh thiếp), được mã hóa, có thời hạn. |
| **Liên kết** | Địa chỉ của một Locker. Trong liên kết tiêu chuẩn, phần sau `#` là khóa của nó; liên kết chỉ dùng cụm mật khẩu không chứa khóa, còn khóa gửi riêng thì đi một mình. |
| **Khóa** | Bí mật giải mã một Locker. Không bao giờ được gửi lên máy chủ. |
| **Cụm mật khẩu** | Bí mật cho một Locker, được trao cho người nhận tách khỏi liên kết: cần cùng với liên kết, hoặc một mình (chỉ cụm mật khẩu). Không phải cụm từ khôi phục của bạn. |
| **Liên kết ngắn** | Một địa chỉ ngắn hơn dẫn tới cùng Locker; khóa vẫn nằm sau `#`. |
| **Xem một lần** | Locker mở được một lần rồi bị xóa. |
| **Quyền truy cập** | Quyền tạo Locker trên máy chủ có yêu cầu. Không bao giờ mở tệp. |
| **Lời mời** | Mã dùng một lần hoặc liên kết thiết lập để thiết lập quyền truy cập; nếu không dùng sẽ hết hạn (mặc định 7 ngày). |
| **Mã thu hồi** | Mã hiển thị một lần khi thiết lập (`PSR-…`). Nó chỉ có thể chấm dứt quyền truy cập của bạn, ngay lập tức và vĩnh viễn; không mở được gì. Thu hồi không hủy thanh toán. |
| **Mã truy cập** | `PSF-XXXX-XXXX-XXXX`: tên quyền truy cập của bạn, không phải bí mật, một mình không mở được gì. |
| **Từ hoặc Biểu tượng truy cập** | Bốn từ hoặc biểu tượng bạn chọn từ lưới 32, sau mã truy cập, để mở quyền truy cập. |
| **Cụm từ khôi phục** | Tùy chọn: 24 từ hiển thị một lần nếu bạn chọn tạo khi thiết lập quyền truy cập. Giúp bạn tự khôi phục quyền truy cập nếu mất mã truy cập hoặc Từ hay Biểu tượng truy cập. Locker không bao giờ lưu và không hiển thị lại. Không phải cụm mật khẩu của Locker nào. |
| **{{ui:tabRecovery}}** | Khóa ngẫu nhiên viết thành 12 đến 24 từ, do công cụ Bí mật tạo cho hồ sơ của riêng bạn, có kiểm tra tích hợp để phát hiện từ gõ sai. Không phải cụm từ khôi phục của bạn. |
| **Gói** | Starter, Plus, Max hoặc Pro: bạn tải lên được bao nhiêu. |
| **Nearby** | Truyền cục bộ trực tiếp giữa hai thiết bị, ghép đôi bằng mã QR (beta). |
| **Mã camera** | Truyền cục bộ bằng mã QR, không cần mạng. |
| **Tạm thời** | Không giữ gì lâu hơn cần thiết: Locker sẽ hết hạn. |
| **Không tri thức** | Máy chủ không đọc được những gì bạn chia sẻ. |
