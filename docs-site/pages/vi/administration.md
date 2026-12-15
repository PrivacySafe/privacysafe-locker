<!--
SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
SPDX-License-Identifier: CC-BY-SA-4.0
-->
title: Quản trị
description: Quản lý lời mời, quyền truy cập, gói, giới hạn và việc dọn dẹp bằng công cụ quản trị qua SSH.

Không có giao diện quản trị trên web. Kết nối qua SSH và chạy công cụ quản trị bằng tài khoản dịch vụ:

```bash
privacysafe-locker-admin COMMAND [options]
```

Các lệnh truy cập giao tiếp với máy chủ đang chạy. Chúng yêu cầu bạn nhập mã truy cập thay vì nhận mã trên dòng lệnh. `revoke` yêu cầu xác nhận. Lệnh xóa chỉ hiển thị bản xem trước cho đến khi bạn thêm `--execute`. Chỉ dùng `--offline` khi máy chủ đã dừng. Các lệnh thay đổi trạng thái hiện tại mà không ghi nhật ký hay giữ lịch sử.

## Lời mời và quyền truy cập

| Lệnh | Chức năng |
|---|---|
| `invite --tier Plus [--invite-ttl 7]` | Tạo lời mời dùng một lần. Lời mời hiển thị một lần và chỉ lưu giá trị băm. Quyền truy cập tạo ra không hết hạn. |
| `invite-cancel` | Hủy lời mời chưa dùng |
| `access-status` | Có tồn tại không và thuộc gói nào |
| `tier-set --tier T` | Đổi gói mà không đặt lại mức sử dụng |
| `revoke` | Kết thúc quyền truy cập vĩnh viễn và xóa hồ sơ của nó. Gõ REVOKE để xác nhận sau khi kiểm tra giao dịch mua. |
| `maintenance` | Dọn lời mời đã hết hạn và thao tác bị kẹt |

## Giới hạn

| Lệnh | Chức năng |
|---|---|
| `limits-policy` | Hiển thị bốn gói và giới hạn máy chủ |
| `limits-show` | Giới hạn đang áp dụng và phần còn lại |
| `limits-set --uploads N --bytes N --max-file N` | Giới hạn tùy chỉnh cho một quyền truy cập |
| `limits-clear` | Quay về giới hạn của gói |
| `allowance-reset` | Nạp đầy hạn mức ngay lập tức |

## Locker và báo cáo

Locker tự động xóa các mục đã hết hạn. Dùng công cụ để xóa Locker cũ hơn số ngày đã chọn. Bạn cũng có thể dừng một Locker bị báo cáo (`disable` kèm mã của nó). Công cụ không thể biết ai đã tạo nó vì thông tin đó không được lưu.

## Plugin WordPress

Dùng `provision-token` để tạo token cho [plugin WordPress](wordpress-plugin.html). Locker hiển thị token một lần. Yêu cầu chỉ được chấp nhận trong vài phút và không được lưu.

## Giá thị trường tiền mã hóa và thanh toán

Quy đổi tiền tệ trong danh thiếp dùng giá công khai. Trình cài đặt thiết lập một dịch vụ giá riêng, mặc định tắt. Để bật:

1. Lưu khóa API CoinGecko vào `/etc/privacysafe-locker/coingecko.key`, chỉ root được đọc. Dùng `sudo install -m 0400 /dev/null` để tạo tệp, rồi `sudoedit` để sửa. Như vậy khóa không nằm trong lịch sử shell.
2. Chạy lệnh này một lần: `sudo /opt/privacysafe-locker-runtime/node/bin/node /opt/privacysafe-locker/tools/market-data/verify-live.mjs /etc/privacysafe-locker/coingecko.key`. Nó kiểm tra gói, số dư và thông tin công khai của token CIA và AUDD.
3. Đặt `MD_TRANSPORT=subscription` trong `/etc/privacysafe-locker/market-data.env`. Chỉ thêm `MD_PUBLISH_CONFIRMED=yes` nếu CoinGecko đã xác nhận bằng văn bản rằng bạn được phép công bố nguồn dữ liệu này. Sau đó chạy `sudo systemctl enable --now privacysafe-locker-market-data`.

Dịch vụ yêu cầu một danh sách tài sản cố định theo lịch cố định, khoảng 108.000 yêu cầu mỗi tháng. Một ngân sách hằng tháng nghiêm ngặt giới hạn mức dùng. Dịch vụ không gửi cho CoinGecko bất kỳ thông tin nào về thành viên của bạn. Mọi tính năng khác của Locker vẫn hoạt động khi không có nó. Xem `tools/market-data/README.md` để biết chi tiết.

## Bảo trì và kiểm tra

| Lệnh | Chức năng |
|---|---|
| `doctor` | Kiểm tra chỉ đọc quyền thư mục, chỉ mục và tệp nhật ký; không có dữ liệu khách hàng |
| `privacy-audit` | Kiểm tra chỉ đọc các cài đặt quyền riêng tư. Không kiểm tra máy chủ lưu trữ, proxy hay bản sao lưu. |
| `defense-audit` | Hiển thị giới hạn tốc độ và dung lượng trống cho tải lên |
| `temp-cleanup` | Xóa các lượt tải lên chưa hoàn tất cũ hơn 24 giờ |
| `purge-older DAYS` | Xem trước việc xóa mọi Locker cũ hơn DAYS; thêm `--execute --confirm-all` để xóa |

Chạy `privacysafe-locker-admin help` để xem danh sách đầy đủ các lệnh và tùy chọn.
