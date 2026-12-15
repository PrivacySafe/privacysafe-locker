<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Cách mã hóa hoạt động
menu: Cách mã hóa hoạt động
description: Tìm hiểu về mã hóa của Locker, bí mật trong liên kết, dẫn xuất khóa, định dạng PLK3, phần đệm và cụm mật khẩu.

Bạn không cần những chi tiết này để dùng Locker. Chúng dành cho ai muốn kiểm chứng cách nó hoạt động. Mã mã hóa nằm trong `client/js/encryption.js`. Tiện ích dùng một bản sao giống hệt, và một bài kiểm thử xác nhận điều đó. AES-256-GCM, HKDF và SHA-2 dùng **Web Crypto** của trình duyệt. Locker tự triển khai scrypt (RFC 7914) vì Web Crypto không cung cấp. Không dùng thư viện mật mã của bên thứ ba.

## Bí mật trong liên kết

Locker tạo một **bí mật 256 bit mới** bằng bộ sinh số ngẫu nhiên an toàn của hệ thống. Nó dùng một giá trị base64url 43 ký tự sau `#` và một tiền tố không gian tên theo ngày tính theo UTC:

```
https://your-locker/#n1-<day>-<tag>.<43-character-secret>
```

Trình duyệt không gửi phần sau `#` trong yêu cầu web, nên nó không đến được máy chủ hay nhật ký máy chủ. Nhưng lịch sử trình duyệt, tiện ích, bộ nhớ tạm và ứng dụng bạn dán vào có thể giữ nó. Locker xóa phần này khỏi thanh địa chỉ khi mở. Các bản sao ở nơi khác vẫn còn.

## Hai giá trị từ một bí mật

**HKDF-SHA-512**, muối là "PrivacySafe Locker PLK3 key derivation" thêm một ký tự NUL và không gian tên, với nhãn khác nhau cho mỗi kết quả:

| Kết quả | Nhãn | Kích thước | Dùng để |
|---|---|---|---|
| Mã định danh lưu trữ công khai | "public storage identifier" | 128 bit | Đặt tên Locker trên máy chủ |
| Khóa tệp | "file-encryption AES-256-GCM" | 256 bit | Mã hóa và giải mã |

ID không làm lộ khóa.

## Định dạng tệp (PLK3)

1. Một **phần đầu 24 byte**: `PLK3`, kích thước bản ghi (1 MB), độ dài siêu dữ liệu, một **tiền tố nonce** ngẫu nhiên 8 byte và số bản ghi.
2. **Siêu dữ liệu đã mã hóa**: tên, loại, kích thước thật, kích thước sau khi độn.
3. **Bản ghi đã mã hóa**: tệp đã độn, chia thành từng phần 1 MB.

Mỗi phần được mã hóa bằng **AES-256-GCM**:

- **Nonce:** tiền tố 8 byte cộng số thứ tự bản ghi. Khóa là duy nhất cho mỗi Locker, nên nonce không bao giờ lặp lại dưới cùng một khóa.
- **Dữ liệu xác thực:** phần đầu cộng số thứ tự bản ghi. Sửa, đảo thứ tự, bỏ hay thêm bản ghi, hoặc sửa phần đầu đều làm giải mã thất bại.
- **Thẻ:** 128 bit cho mỗi bản ghi.

Các bản ghi hỗ trợ truyền luồng tệp lớn và phát hiện hư hỏng ngay ở bản ghi không hợp lệ đầu tiên. Xem CRYPTOGRAPHY.md trong mã nguồn để biết đặc tả đầy đủ, đã được kiểm chứng bằng một trình giải mã độc lập.

## Che giấu kích thước

**Kích thước tệp:** Locker đệm tệp bằng số 0 tới ít nhất 256 KiB, rồi tới một trong tám hạng kích thước cho mỗi lần tăng gấp đôi (nhiều nhất 12,5% trên mức tối thiểu). Phần đệm được mã hóa và xác thực, không bao giờ bị cắt bớt để vừa giới hạn. **Siêu dữ liệu:** luôn là 4.096 byte trước khi mã hóa. Bản ghi dữ liệu dùng các khối 1 MiB.

## Cụm mật khẩu

Được gia cố bằng **scrypt** (N = 2^17, r = 8, p = 1; 128 MB mỗi lần đoán).

- **Liên kết và cụm mật khẩu:** Bí mật trong liên kết cung cấp muối scrypt (nhãn "passphrase salt"). Locker dẫn xuất khóa từ cả hai bí mật (nhãn "file-encryption AES-256-GCM with passphrase"). Người nhận nhập cụm mật khẩu trước khi tải xuống.
- **Chỉ cụm mật khẩu:** Liên kết chứa một định vị ngẫu nhiên và muối, nhưng không có khóa. Sự bảo vệ hoàn toàn phụ thuộc vào cụm mật khẩu. Chỉ bốn từ hoặc biểu tượng cảm xúc thì bảo vệ yếu trước việc đoán ngoại tuyến. Bạn phải xác nhận rủi ro này để dùng chế độ này. Nên ưu tiên liên kết và cụm mật khẩu.

Locker bỏ qua chữ hoa hay chữ thường, khoảng trắng và dấu câu trong cụm mật khẩu. Nó không bao giờ lưu hay gửi chúng.

## Gửi khóa riêng

Chia sẻ liên kết không kèm bí mật, và chia sẻ riêng bí mật 43 ký tự. Trình duyệt của người nhận kiểm tra khóa có khớp với Locker không trước khi tải xuống.

## Liên kết ngắn

Mã ngắn trỏ tới ID công khai. Bí mật sau `#` được giữ nguyên qua bước chuyển hướng và không bao giờ đến máy chủ.

## Phía người nhận

Trình duyệt của người nhận dẫn xuất khóa, tải Locker xuống và kiểm tra phần đầu cùng mọi bản ghi. Nó chỉ hiển thị hoặc lưu tệp sau khi mọi kiểm tra đều đạt. Tệp có thể chạy mã chỉ được tải xuống và không bao giờ mở trong trang.

## Vì sao kháng được máy tính lượng tử

Chỉ mật mã đối xứng (AES-256-GCM, HKDF-SHA-512, scrypt và SHA-2) bảo vệ các Locker đã lưu. Khóa tệp không bao giờ dùng trao đổi khóa công khai, thứ mà máy tính lượng tử có thể phá. Thuật toán Grover để lại cho AES-256 khoảng 128 bit độ mạnh. Điều này bảo vệ tệp đã lưu trước kiểu tấn công "thu thập bây giờ, giải mã sau". HTTPS hoặc Tor bảo vệ kết nối một cách riêng biệt. Cụm mật khẩu yếu vẫn yếu.

## Truyền cục bộ

**Nearby (beta):** dùng WebRTC (DTLS) và bản ghi AES-256-GCM theo từng chiều, với khóa dẫn xuất từ mã ghép nối riêng tư. Hai bên xác nhận tám biểu tượng cảm xúc khớp nhau trước khi gửi bất kỳ chi tiết nào về tệp. Địa chỉ mạng có thể bị thấy. **Mã camera:** AES-256-GCM dùng khóa dẫn xuất từ các từ (mặc định bốn, tối đa 24) bằng PBKDF2-SHA-256 (600.000 vòng). Mã bị ghi lại cho phép đoán ngoại tuyến. Chế độ tăng cường dùng một mã QR riêng cho khóa riêng 256 bit. Xem [Chuyển cục bộ](local-transfer.html).
