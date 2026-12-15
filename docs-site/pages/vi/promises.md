<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Cam kết về bảo mật và quyền riêng tư
menu: Cam kết của chúng tôi
description: Đọc các cam kết về bảo mật và quyền riêng tư, cách chúng tôi kiểm thử và nơi sự bảo vệ dừng lại.

Mỗi cam kết giải thích cách chúng tôi giữ lời và cách chúng tôi kiểm thử. Bạn có thể tự xem mã nguồn công khai.

## Chúng tôi cam kết

### 1. Chúng tôi không đọc được thứ bạn chia sẻ

Locker mã hóa nội dung trên thiết bị của bạn trước khi tải lên. **Cách chúng tôi giữ lời:** Khóa nằm sau `#` trong liên kết, trong khóa riêng hoặc trong cụm mật khẩu, và không bao giờ đến máy chủ. **Cách chúng tôi kiểm thử:** Chúng tôi mã hóa bằng mã thật của trang web và tiện ích, rồi kiểm tra rằng bản sao trên máy chủ không chứa gì từ bản gốc.

### 2. Quyền truy cập không bao giờ mở tệp

Lời mời, mã truy cập, từ hoặc biểu tượng cảm xúc truy cập và gói chỉ cho phép tạo Locker. **Cách chúng tôi giữ lời:** Mỗi Locker có một khóa mới không liên quan đến mã truy cập của bạn. **Cách chúng tôi kiểm thử:** Chúng tôi thử token cấp phát bị đánh cắp, từ truy cập, lời mời, mã thu hồi, địa chỉ Locker công khai và khóa của Locker khác. Không thứ nào mở được Locker.

### 3. Không có tài khoản thông thường hay hồ sơ cá nhân

Không có tài khoản thông thường: không tên, email, số điện thoại, tên người dùng hay mật khẩu. Quyền truy cập của bạn chỉ là một bản ghi không thể đọc về hạn mức. **Cách chúng tôi giữ lời:** Lời mời dùng một lần và từ hoặc biểu tượng cảm xúc truy cập. Thanh toán nằm ngoài Locker. **Cách chúng tôi kiểm thử:** Chúng tôi kiểm tra hồ sơ truy cập để tìm thông tin nhận dạng.

### 4. Tải lên ẩn danh, không lưu liên kết giữa quyền truy cập và tệp

**Cách chúng tôi giữ lời:** Ở nơi tạo Locker cần quyền truy cập, hai dịch vụ riêng biệt cùng làm việc. Dịch vụ cấp quyền kiểm tra quyền truy cập của bạn và ký một token tải lên đã làm mù; nó không bao giờ thấy token, tệp hay Locker của bạn. Dịch vụ lưu trữ nhận token ẩn danh đó và không bao giờ nhận mã truy cập của bạn, nên không thể biết một lần tải lên đến từ quyền truy cập nào. Hạn mức đếm mức sử dụng, không đếm bạn tạo những Locker nào. **Cách chúng tôi kiểm thử:** Chúng tôi kiểm tra rằng các lần tải lên chỉ mang token, và sau khi tải lên thì tìm mọi mã định danh Locker trong bản ghi truy cập. Không có cái nào được lưu ở đó.

### 5. Giữ ít nhất có thể, trong thời gian ngắn nhất có thể

Locker xóa ngay các Locker đã hết hạn và quyền truy cập đã kết thúc. Bản sao lưu của đơn vị vận hành nằm ngoài ứng dụng. Nó cố ý không giữ địa chỉ IP, thông tin trình duyệt, nhật ký xem hay nhật ký quản trị. Giới hạn tốc độ dùng định danh tạm thời trong bộ nhớ. Dấu thời gian hệ thống tệp có thể còn lại, và nhật ký lưu trữ cùng proxy cần được xem xét riêng. **Cách chúng tôi kiểm thử:** Chúng tôi kiểm tra toàn bộ đầu ra của máy chủ trong lúc tải lên, tải xuống và khi có lỗi để tìm địa chỉ, định danh và chuỗi trình duyệt.

### 6. Không theo dõi hay phân tích của bên thứ ba

Không phân tích, không trình theo dõi, không tập lệnh, phông chữ hay hình ảnh bên ngoài. Không gửi thông tin trang giới thiệu. **Cách chúng tôi kiểm thử:** Chúng tôi tải mọi màn hình và kiểm tra yêu cầu bên ngoài, cookie và dữ liệu lưu trữ còn sót.

### 7. Locker giảm tối đa thứ còn lại trong trình duyệt

Locker không lưu khóa tệp, cụm mật khẩu hay nội dung. Tiện ích giữ các liên kết chia sẻ đã hoàn tất trong bộ nhớ phiên một thời gian ngắn. Thiết bị của bạn giữ một khóa chỉ dùng để xóa (không mở được Locker) và cài đặt của bạn. Trình duyệt và hệ điều hành có thể giữ dữ liệu riêng của chúng. **Cách chúng tôi kiểm thử:** Chúng tôi tìm khóa, cụm mật khẩu và nội dung trong mọi kho lưu trữ của trình duyệt trên cả hai thiết bị.

### 8. Bí mật được ẩn với người xung quanh ngay từ đầu

Khóa, mã QR và cụm mật khẩu ban đầu đều bị ẩn. Locker ẩn lại chúng khi bạn chuyển ứng dụng.

### 9. Đây là phần mềm tự do bạn có thể kiểm tra

Locker là phần mềm tự do và nguồn mở 100% (FLOSS), kể cả các bài kiểm thử. Nó được cấp phép theo GNU AGPL phiên bản 3 trở lên. Ai cũng có thể đọc, chạy và kiểm chứng nó.

### 10. Nearby không cần dịch vụ báo hiệu

Nearby (beta) dùng mã camera để ghép nối thiết bị, rồi gửi tệp trực tiếp. Nó không cần máy chủ báo hiệu, STUN hay TURN. Thiết bị và mạng vẫn có thể thấy chi tiết kết nối. Nearby không phải là phương thức truyền qua Tor hay I2P.

## Điều không dịch vụ nào cam kết được

- **Mã đến với bạn.** Máy chủ kiểm soát JavaScript mà nó cung cấp và có thể thay đổi. [Tiện ích trình duyệt](extension.html) chạy mã đã cài đặt. Mã nguồn công khai cho thấy máy chủ đáng ra phải cung cấp gì.
- **Kích thước và thời gian.** Máy chủ thấy kích thước đã mã hóa, thời điểm hết hạn và các yêu cầu. Kích thước có thể gợi ý độ dài nội dung.
- **Thiết bị của bạn.** Phần mềm độc hại hoặc trình duyệt bị xâm nhập có thể thấy những gì bạn thấy.
- **Hồ sơ ngoài Locker.** Mạng, nhà cung cấp lưu trữ và trang bạn mua hàng có thể giữ hồ sơ riêng.
- **Ẩn danh trên mạng.** Token tải lên ẩn danh che giấu lần tải lên đến từ quyền truy cập nào, không che giấu nơi bạn kết nối. Người theo dõi dịch vụ hoặc mạng của bạn có thể ghép các yêu cầu theo thời điểm. Hãy dùng Tor để ẩn địa chỉ của bạn.

Xem [Mô hình mối đe dọa](threat-model.html).
