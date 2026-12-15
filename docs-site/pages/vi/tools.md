<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Ghi chú, ảnh, bản ghi và bí mật
menu: Công cụ
description: Viết ghi chú có định dạng, chỉnh sửa ảnh, ghi âm và quay video, tạo bí mật ngay trên thiết bị.

## Ghi chú

Viết ghi chú trên màn hình chính hoặc chọn **{{ui:formattedMemo}}** cho tiêu đề, danh sách, liên kết và xem trước. Locker mã hóa ghi chú giống như tệp và hiển thị có định dạng cho người nhận.

## Ảnh

Chụp ảnh hoặc chọn một ảnh. Trước khi khóa, dùng **{{ui:peEdit}}** để:

- **Che giấu:** Dùng cọ hoặc khung để làm mờ một vùng (mặc định), tạo điểm ảnh hoặc tô kín. **{{ui:peFaces}}** xuất hiện nếu trình duyệt hỗ trợ nhận diện khuôn mặt. Dùng **{{ui:peFill}}** để giấu văn bản nhạy cảm. Làm mờ và tạo điểm ảnh đôi khi có thể bị đảo ngược.
- **{{ui:peDraw}}** bằng sáu màu, thêm **{{ui:peText}}**, hoặc dùng **{{ui:peCrop}}**, **{{ui:peAdjust}}**, **{{ui:peRotate}}** và **{{ui:peFlip}}**.

Locker áp dụng các chỉnh sửa lên một ảnh mới. Khi **{{ui:loMetaPhoto}}** được bật theo mặc định, nó cố xóa siêu dữ liệu được hỗ trợ khỏi JPEG, PNG và WebP. Nó cũng cố xóa siêu dữ liệu vị trí được hỗ trợ khỏi bản ghi MP4, MOV, M4A và 3GP trước khi mã hóa. Nó không thể xóa mọi chi tiết khỏi mọi định dạng. Nếu việc xóa thất bại hoặc định dạng không được hỗ trợ, Locker sẽ hỏi trước khi gửi bản gốc. Hãy kiểm tra cả nội dung hiển thị để tìm chi tiết nhận dạng.

## Giọng nói và video

Ghi âm ghi chú giọng nói và quay video ngay trong trình duyệt. Camera và micro chỉ chạy khi trình ghi đang mở. Tính năng bảo vệ tần số cao theo dõi các âm ẩn trên 17,8 kHz mà một số thiết bị theo dõi sử dụng. Nó dừng ghi nếu phát hiện một âm, nhưng không thể xác định nguồn. Việc phát hiện không chứng minh có theo dõi. Tính năng này dừng ghi thay vì xóa âm khỏi tệp đã lưu.

## Bí mật

Dùng **{{ui:makeSecret}}** để tạo mật khẩu, cụm mật khẩu, mã xác minh, khóa từ và mã kiểm tra trên thiết bị của bạn. Nó cũng có thể đọc mã điểm ảnh PrivacySafe. Không có gì rời khỏi thiết bị trừ khi bạn chia sẻ trong một Locker. Kết quả bị làm mờ cho đến khi bạn chạm vào.

Chọn loại bí mật. Chọn **{{ui:back}}** để quay lại danh sách. Kết quả hiện trước, kèm tùy chọn hiện, ẩn hoặc tạo thêm. Tinh chỉnh bí mật trong **{{ui:settings}}**.

Cụm mật khẩu và khóa từ dùng [PrivacySafe Positive Mnemonic Wordlist](https://github.com/PrivacySafe/privacysafe-mnemonic-wordlist). Danh sách gồm 2.048 từ thân thiện, phù hợp môi trường làm việc. Công cụ bí mật được lấy cảm hứng từ [PrivacySafe Bot](https://privacysafe.bot).

Mã xác minh giúp xác nhận Locker đã đến đúng người nhận. Chia sẻ mã trong một Locker và so sánh trong một cuộc gọi. Nó chỉ giúp nhận ra người kia nếu bạn đã biết giọng nói hoặc khuôn mặt của họ. Nếu có, hãy dùng **{{ui:hrTitle}}** để giấu một tin nhắn mã hóa trong ảnh hoặc văn bản (xem [Giấu hoặc hiện](hide-or-reveal.html)).
