<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Câu hỏi thường gặp
menu: Câu hỏi thường gặp
description: Câu trả lời nhanh về quyền truy cập, liên kết, cụm mật khẩu, giới hạn, điện thoại, Tor và quyền riêng tư.

## Dùng Locker

### Tôi có cần tài khoản không?

Không. Ai cũng có thể mở Locker mà không cần tài khoản. Trên máy chủ yêu cầu quyền truy cập để tạo Locker, hãy dùng mã truy cập và bốn từ hoặc biểu tượng cảm xúc truy cập. Bạn cũng có thể thiết lập cụm từ khôi phục tùy chọn. Không cần email hay mật khẩu. Xem [Truy cập](access.html).

### Làm sao để có quyền truy cập?

Chọn **{{ui:agSeePlans}}** rồi chọn một gói, hoặc hỏi đơn vị vận hành Locker của bạn. Bạn sẽ nhận email thiết lập. Mở liên kết và chọn **{{ui:agContinue}}**, hoặc chọn **{{ui:agHaveInvite}}** và dán lời mời. Xem [Bắt đầu](get-started.html#get-access).

### Tôi có thể đổi gói không?

Có. Đưa cho bộ phận hỗ trợ **{{ui:refLabel}}** hiển thị trong **{{ui:settings}}**. Riêng mã này không mở được gì, nên chia sẻ với bộ phận hỗ trợ là an toàn. Xem [Gói](plans.html).

### Tôi có thể tự chấm dứt quyền truy cập không?

Có, bất cứ lúc nào. Dùng mã thu hồi bạn nhận được khi thiết lập. Chọn **{{ui:rvLink}}** trên màn hình truy cập. Việc thu hồi diễn ra ngay và vĩnh viễn. Các tệp đã chia sẻ không bị ảnh hưởng. Thu hồi quyền truy cập không dừng thanh toán, nên hãy liên hệ bộ phận hỗ trợ cho việc đó. Xem [Truy cập](access.html).

### Ai mở được Locker tôi gửi?

Bất kỳ ai có liên kết đầy đủ. Cụm mật khẩu hoặc khóa riêng sẽ thêm một bí mật nữa. Hãy cân nhắc **{{ui:loViewOnce}}**. Xem [Chia sẻ](sharing.html).

### Một Locker tồn tại bao lâu?

Cho đến khi hết hạn hoặc đạt giới hạn số lần mở. Bạn đặt cả hai khi chọn **{{ui:lockIt}}**. Sau đó Locker xóa dữ liệu đã mã hóa.

### Tôi có thể xóa Locker sớm không?

Có. Trên thiết bị đã tạo nó, chọn **{{ui:deleteNow}}** trong **{{ui:more}}**.

### Tệp có thể lớn đến đâu?

Mặc định là 100 MB. Giới hạn của bạn hiển thị trên màn hình chính. Xem [Gói](plans.html).

### Gửi liên kết qua ứng dụng chat có an toàn không?

Bản xem trước liên kết không tính là một lần mở. Tệp mã hóa chưa được tải xuống cho đến khi ai đó chọn **{{ui:openBtn}}**. Nhưng ai đọc cuộc trò chuyện cũng vẫn thấy liên kết. Với tệp nhạy cảm, hãy thêm cụm mật khẩu và gửi riêng.

### Nếu tôi mất liên kết hoặc quên cụm mật khẩu thì sao?

Máy chủ không bao giờ nhận khóa liên kết hay cụm mật khẩu, nên không ai có thể khôi phục chúng cho bạn. Hãy tạo Locker mới.

### Có dùng được trên điện thoại không?

Có. Dùng bất kỳ trình duyệt điện thoại hiện đại nào mà không cần cài gì. Quét mã camera cần trình duyệt có trình đọc QR, như Chrome trên Android.

### Có dùng được bằng ngôn ngữ khác, hoặc chế độ sáng hay tối không?

Có. Chọn trong 17 ngôn ngữ bằng biểu tượng quả địa cầu ở đầu trang. Locker mặc định theo giao diện của thiết bị. Chọn sáng hoặc tối trong **{{ui:thAppearance}}** ở **{{ui:settings}}**. Xem [Ngôn ngữ và trợ năng](languages-accessibility.html).

## Quyền riêng tư và bảo mật

### PrivacySafe hoặc máy chủ có đọc được tệp của tôi không?

Không. Locker mã hóa tệp trên thiết bị của bạn. Trong liên kết tiêu chuẩn, khóa nằm sau `#`, và trình duyệt không gửi phần này lên máy chủ. Xem [Cách mã hóa hoạt động](encryption.html).

### Máy chủ biết gì về tôi?

Càng ít càng tốt. Ứng dụng không giữ tên, email, tài khoản hay địa chỉ IP. Nó lưu Locker đã mã hóa, kích thước làm tròn và thời điểm hết hạn. Xem [Quyền riêng tư](privacy.html).

### Có ai đoán được liên kết của Locker không?

Liên kết tiêu chuẩn chứa một bí mật ngẫu nhiên 256 bit, nên việc đoán là không khả thi. Liên kết chỉ dùng cụm mật khẩu chỉ mạnh bằng cụm mật khẩu.

### Locker có an toàn trước máy tính lượng tử tương lai không?

Tệp đã lưu dùng mã hóa đối xứng (AES-256), và khóa của chúng không bao giờ dùng trao đổi khóa công khai. Điều này được thiết kế để chống tấn công lượng tử. Cụm mật khẩu yếu vẫn yếu.

### Locker có chạy qua Tor không?

Có, kể cả địa chỉ onion. Tor Browser chặn Nearby; mã camera và Locker thông thường vẫn chạy.

### Quyền truy cập có mở được tệp của tôi không?

Không. Mã truy cập và từ hoặc biểu tượng cảm xúc truy cập cho phép bạn tạo Locker. Để mở một Locker, bạn cần liên kết của nó và cụm mật khẩu nếu có.

### Tôi nên làm gì nếu ai đó biết Từ hoặc Biểu tượng truy cập của tôi?

Dùng cụm từ khôi phục để chọn mới, chấm dứt quyền truy cập bằng mã thu hồi, hoặc liên hệ hỗ trợ kèm mã truy cập. Không cách nào trong số này mở được Locker. Vì quyền riêng tư, truy cập và thanh toán được quản lý riêng. Thu hồi quyền truy cập không hủy thanh toán. Hãy liên hệ hỗ trợ để hủy thanh toán hoặc xin quyền truy cập mới.

## Tự vận hành Locker

### Locker có phải phần mềm tự do không?

Có. PrivacySafe Locker là phần mềm tự do và nguồn mở 100% (FLOSS), cấp phép theo GNU AGPL phiên bản 3 trở lên. Xem [Giấy phép](license.html).

### Tôi có thể tự chạy Locker không?

Có. Xem [Tự lưu trữ](self-hosting.html) và [Quản trị](administration.html).

### Báo cáo sự cố ở đâu?

Lỗi tại [psafe.ly/bugs](https://psafe.ly/bugs); sự cố bảo mật gửi riêng tới security@privacysafe.net. Đừng bao giờ kèm liên kết, khóa hay cụm mật khẩu của Locker.
