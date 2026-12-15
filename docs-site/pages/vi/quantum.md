<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Kháng lượng tử
description: Vì sao mã hóa tệp đã lưu chống được tấn công lượng tử, kết nối khác ra sao và cách chọn cụm mật khẩu.

Locker dùng mã hóa **kháng lượng tử** cho tệp đã lưu. Khóa tệp không bao giờ phụ thuộc vào mật mã khóa công khai mà máy tính lượng tử có thể phá.

## Tệp của bạn: chỉ khóa đối xứng

Mọi Locker đều dùng AES-256-GCM. Locker dẫn xuất khóa mã hóa bằng HKDF-SHA-512 từ một bí mật ngẫu nhiên 256 bit được tạo trên thiết bị của bạn. Bí mật này không bao giờ dùng trao đổi khóa công khai. Khi chia sẻ tiêu chuẩn, nó đi sau `#` trong liên kết và không bao giờ đến máy chủ.

- **Thuật toán Grover** tăng tốc việc đoán khóa đối xứng, giảm độ mạnh hiệu quả của chúng khoảng một nửa. Khóa 256 bit giữ được khoảng 128 bit, vượt xa mọi tấn công thực tế.
- **Thuật toán Shor** phá RSA và trao đổi khóa đường cong elliptic. Locker không dùng cả hai cho khóa tệp, nên Locker đã lưu không phụ thuộc vào các thuật toán này.

## Kết nối: trao đổi khóa lai khi được hỗ trợ

HTTPS bảo vệ kết nối tới máy chủ. Chứng chỉ web chứng minh danh tính máy chủ, nhưng chưa kháng lượng tử. Locker không dựa vào mật mã dựa trên dàn để bảo vệ tệp, vì gần đây có những nỗ lực phá hoặc làm suy yếu nó. Như [Bruce Schneier](https://www.schneier.com/blog/archives/2026/11/will-ai-break-cryptography-this-week.html) nói: "the new post-quantum lattice-based algorithms are easier targets." AES-256-GCM bảo vệ tệp của bạn bằng một khóa không bao giờ đi qua kết nối tới máy chủ.

Xem [Điểm mạnh trong cách tiếp cận của Locker](strengths.html) để biết thiết kế của nó xử lý các tấn công đang phát triển ra sao, kể cả phân tích thừa số nhanh hơn.

## Chỗ bạn quan trọng: cụm mật khẩu

Độ dài cụm mật khẩu luôn quan trọng, dù có máy tính lượng tử hay không. Bất kỳ ai có liên kết chỉ dùng cụm mật khẩu đều có thể thử đoán một cụm ngắn ngoại tuyến. Với tệp nhạy cảm, hãy dùng liên kết và cụm mật khẩu cùng nhau, hoặc chọn cụm mật khẩu được tạo dài hơn.

Kháng lượng tử, không phải miễn nhiễm lượng tử. Không ai đoán trước được mọi đột phá nghiên cứu trong tương lai.
