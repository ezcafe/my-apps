# Giữ đúng số dư và lịch sử giao dịch Money

Yêu cầu gốc — `$my-dev-flow-v3 update follow suggestions above`

Đây là thay đổi cần thiết kế bằng văn bản vì liên quan đến dữ liệu đã ghi sổ, giao diện và nhiều đường ghi giao dịch.

**Has UI (tentative)** — yes. Các thao tác chuyển tiền, điều chỉnh số dư và đổi tiền tệ cần phản hồi rõ ràng trên giao diện hiện có.

## Mục tiêu và phạm vi đề xuất

**P0 — Giữ đúng số tiền của từng tài khoản**

- Ghi rõ bên chuyển và bên nhận. Khi sửa hoặc xóa từ một trong hai bên, cả cặp và số dư liên quan cùng thay đổi hoặc cùng giữ nguyên nếu có lỗi.
- Lưu được số dư đầu kỳ và lịch sử điều chỉnh để giải thích số dư hiện tại. Trước khi ghi thay đổi vào dữ liệu cũ, chạy báo cáo chỉ đọc để rà soát các cặp chuyển tiền và đối chiếu số dư từng tài khoản.
- Chặn đổi đơn vị tiền tệ khi không gian làm việc đã có bút toán. Giữ chính xác số tiền theo đơn vị nhỏ nhất, báo lỗi nếu vượt giới hạn số nguyên an toàn.

**P1 — Tránh ghi trùng và tính sai khi nhiều thao tác xảy ra cùng lúc**

- Gửi lại cùng một yêu cầu tạo giao dịch chỉ ghi sổ một lần. Hai giao dịch riêng do người dùng chủ ý tạo vẫn được ghi nhận dù trùng số tiền và ngày.
- Khi nhập sao kê cTrader vào Investments, dùng mã giao dịch từ nguồn nếu có. Lưu mã riêng để việc sửa ghi chú không làm mất dấu giao dịch đã nhập.
- Khi sửa hoặc xóa, khóa các dòng liên quan trước khi đọc trạng thái cũ để tính thay đổi số dư.

## Cách kiểm chứng và hành vi cần giữ

Chuyển 100.000 VND từ A sang B phải làm A giảm 100.000 và B tăng 100.000 ngay cả khi hai dòng cùng thời điểm và mã của A đứng sau mã của B. Trường hợp đã tái hiện cho kết quả ngược. Chỉ kiểm tra tổng hai tài khoản sẽ bỏ sót lỗi này.

Sửa thành 120.000 VND phải cập nhật đúng cả hai bên. Xóa phải hoàn lại tác động của cả cặp. Chuyển nội bộ không làm tăng thu hay chi. Giữ nguyên phân quyền theo không gian làm việc và các giao dịch hợp lệ đã có.

## Giả định cần xác nhận

Khuyến nghị làm cả P0 và P1 theo thứ tự trên. Lần rà soát đầu chỉ báo cáo. Nếu thiếu căn cứ về chiều chuyển hoặc số dư đầu kỳ, đánh dấu tài khoản cần kiểm tra và giữ nguyên dữ liệu. Cách này tránh sửa nhầm lịch sử, nhưng một số tài khoản sẽ cần đối chiếu thủ công trước khi kết luận số dư đúng hay sai.

Không tự suy chiều từ mã định danh, thời gian hoặc ghi chú. Không tạo khoản điều chỉnh để che chênh lệch. Đợt này chưa thêm liên kết hoàn tiền, quy đổi ngoại tệ hay xử lý thanh toán thực qua nhà cung cấp.

## Căn cứ trong mã hiện tại

- `lib/money-account-balance.ts` và `lib/money-services/transactions.ts` — chiều chuyển phụ thuộc thứ tự thời gian và mã dòng. Sửa, xóa đọc giao dịch trước khi vào khối cập nhật.
- `lib/money-services/accounts.ts` và `lib/money-services/workspace-money.ts` — cho phép ghi trực tiếp số dư và thay đổi tiền tệ mặc định.
- `lib/investment-services/import-statement.ts` — tìm mã ngoài trong ghi chú khi kiểm tra trùng.

## Câu hỏi còn mở

Bạn muốn giữ hay điều chỉnh điểm nào trong đề xuất làm P0 rồi P1, trong đó lần rà soát đầu chỉ báo cáo và giữ nguyên dữ liệu cũ khi chưa rõ chiều chuyển tiền hoặc số dư đầu kỳ?
