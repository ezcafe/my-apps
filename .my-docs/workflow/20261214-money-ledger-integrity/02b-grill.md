# Grill log

**Result:** frontier-empty

clarity-check ok — grill

## Design tree

- P0 đã rõ theo D01–D02. Bút toán mới ở Money, kể cả dòng Money do Investments tạo, phải tác động đúng một lần lên số dư. Vị thế mở chưa ghi sổ không tác động đến tiền. Giữ dữ liệu cũ thiếu căn cứ để rà soát.
- P1 đã rõ mục tiêu theo D03. Hai quyết định độc lập dưới đây ảnh hưởng đến khách API hiện có và quyền chủ động nhập trùng trong giao diện.

## Round log

### Round 1

❓ **Q1 – Khách GraphQL cũ**. Có giữ khả năng tạo giao dịch khi khách cũ chưa gửi mã yêu cầu không?

➡️ **Khuyến nghị có**. Ứng dụng luôn tạo một mã cho mỗi lần người dùng chủ động ghi và dùng lại mã đó khi thử lại. Ví dụ, gửi `clientRequestId: "a123"` hai lần chỉ ghi một lần. Khách cũ vẫn hoạt động nhưng chưa được chống ghi trùng cho tới khi gửi mã.

**Cách khác**. Bắt buộc có mã ngay. Ví dụ, `moneyTransactionCreate` thiếu mã bị từ chối trước khi ghi. Mọi yêu cầu được chấp nhận đều có thể thử lại an toàn, nhưng các tích hợp cũ phải cập nhật ngay.

---

❓ **Q2 – Nhập lại sao kê cTrader**. Có luôn bỏ qua dòng trùng mã nguồn đã ghi, kể cả khi người dùng bỏ chọn “Skip existing duplicates” không?

➡️ **Khuyến nghị có**. Ví dụ, cùng giao dịch đã đóng `DID42` của cùng tài khoản nguồn xuất hiện ở hai sao kê chỉ được ghi một lần. Tránh cộng tiền hai lần ngay cả khi ghi chú đã đổi. Người dùng mất quyền ép nhập lại dòng có mã trùng. Dòng thiếu mã phải được phân biệt rõ và không được tự loại chỉ vì trùng số tiền, ngày.

**Cách khác**. Giữ quyền ép nhập trùng. Ví dụ, bỏ chọn và xác nhận để nhập thêm một dòng `DID42`. Người dùng có thể tự xử lý ngoại lệ nhưng số dư có thể bị cộng hai lần.

### Round 1 — kết luận

Q1 theo yêu cầu giữ tương thích do điều phối viên chuyển lại (D04). Q2 theo lời người dùng “luôn bỏ qua mã đã ghi” (D05). Không còn lựa chọn nào cần người dùng quyết định trước thiết kế.

## Material decisions

| ID | Date | Decision and rationale | Supersedes |
|----|------|------------------------|------------|
| D01 | 2026-12-14 | P0 trước P1. Ghi chiều chuyển rõ ràng, sửa và xóa cả cặp, lưu đầu kỳ và điều chỉnh, chặn đổi đơn vị khi có bút toán, giữ số nguyên an toàn. Kiểm tra riêng từng tài khoản vì tổng có thể vẫn đúng khi đảo chiều. | — |
| D02 | 2026-12-14 | Rà soát lịch sử lần đầu chỉ đọc. Giữ và đánh dấu dữ liệu thiếu căn cứ. Không tự bù chênh lệch hay suy chiều từ ngày, mã hoặc ghi chú. | — |
| D03 | 2026-12-14 | Chống ghi trùng theo lần tạo giao dịch GraphQL và mã dòng cTrader khi có. Khóa trước khi đọc trạng thái để cập nhật. Hai giao dịch độc lập có thể trùng ngày và số tiền. | — |
| D04 | 2026-12-14 | Q1. Giữ `clientRequestId` tùy chọn để khách GraphQL cũ vẫn ghi được. Ứng dụng cấp một mã cho mỗi lần chủ động tạo và dùng lại khi thử lại. Chỉ yêu cầu có mã mới được bảo đảm chống ghi trùng. | — |
| D05 | 2026-12-14 | Q2. Người dùng chọn “luôn bỏ qua mã đã ghi”. Khi trùng mã trong cùng nguồn cTrader, bỏ qua ngay cả khi bỏ chọn kiểm tra trùng để tránh ghi tiền hai lần. Không dùng riêng số tiền và ngày thay cho mã. | — |
