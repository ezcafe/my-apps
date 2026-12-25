# Analysis

**Result:** done

clarity-check ok — analyze

## Context

Đã xác nhận P0 rồi P1. Đối chiếu từng tài khoản theo số đầu kỳ, bút toán có dấu và điều chỉnh. Không tự xác định số đầu kỳ từ chính số đang cần kiểm tra. Đây là phân tích mã, chưa phải báo cáo đối chiếu dữ liệu thật.

### P0

- `lib/money-account-balance.ts` và `lib/money-services/transactions.ts` dùng thứ tự của cặp làm dấu. Hai dòng cùng thời điểm có thể bị đảo chiều. Tạo khóa lần lượt từng tài khoản. Sửa chỉ đồng bộ cờ loại trừ báo cáo. Xóa một dòng làm dòng kia thành khoản ra. Phải giữ nguyên thu chi thông thường và cập nhật cặp từ bất kỳ bên nào.
- `components/transaction-edit-form.tsx` đặt bên chuyển theo dòng được mở và có thể chọn mặc định tài khoản nhận đầu tiên. Kiểm tra với ít nhất ba tài khoản. Các luồng chọn nhiều trong `transaction-bulk-edit-modal.tsx`, `money-transaction-stream.tsx` và `analytics-transactions-table.tsx` có thể gửi hai mã cho cùng một cặp. `lib/analytics-balance-series.ts` lọc tài khoản trước khi gom cặp nên có thể chỉ nhìn thấy dòng nhận.
- `lib/money-import-csv.ts` đọc mã nhóm, không đọc chiều. `lib/money-import.ts` gán chiều theo thứ tự và cho phép dòng lẻ ở bước tính tiền. `lib/validators/money.ts` cấm chuyển định kỳ khi tạo giao dịch nhưng mẫu riêng vẫn nhận loại chuyển. `lib/money-services/recurrence.ts` chỉ chèn một dòng. Kiểm tra cả các mẫu cũ trước khi chạy.
- `db/migrations/0034_security_perf_hardening.sql` bỏ trigger cập nhật số dư. Mã ứng dụng phải áp dụng đúng một lần cho từng bút toán. `lib/investment-services/activities.ts` và `import-statement.ts` ghi lãi lỗ đã chốt hoặc tiền vào ra mà không gọi hàm cập nhật số dư. Xóa qua Investments còn có thể xóa trực tiếp một dòng Money theo mã. Phân biệt vị thế mở chưa ghi sổ. Không tự cộng lại dữ liệu quá khứ.
- `lib/money-services/accounts.ts` cập nhật số dư trực tiếp. `components/money-settings/money-settings-accounts.tsx` gửi lại số dư cả khi chỉ đổi tên và biến giá trị không đọc được thành 0. `lib/money-import.ts` có thể ghi đè tài khoản hệ thống. Xem thêm `money-seed-defaults.ts`, `money-clone-workspace.ts` (sao chép số dư mà không có giao dịch), `workspace-reset.ts` và `money-reset-workspace.ts`.
- REST và GraphQL cập nhật `workspace.defaultCurrency` riêng. Danh sách tài khoản hiển thị tiền tệ của workspace, kể cả khi khác cột của tài khoản. Cần xét thiết lập lần đầu, tài khoản mặc định chưa có tiền, đồng tiền giữ nguyên, tiền đầu kỳ khác 0, tài khoản lưu trữ và ghi đồng thời. Không tự quy đổi số tiền cũ.
- `db/schema/money.ts` dùng bigint ánh xạ sang number. `lib/graphql/money-typeDefs.ts` dùng Int cho số tiền giao dịch và số dư. `lib/graphql/money-resolvers.ts` đã có BigInt cho các trường khác. Kiểm tra các số vượt 2.147.483.647 nhưng còn an toàn, lúc đọc, nhập và sau khi cộng trừ. Không làm tròn số vượt giới hạn để so khớp khi đối chiếu.

### P1

- `moneyTransactionCreate` chưa có mã yêu cầu trong dữ liệu đầu vào. `requestId` ở GraphQL phục vụ theo dõi. Kiểm tra cả biểu mẫu, trung tâm lệnh, tài liệu API và các lời gọi nội bộ của Loans. Gửi lại phải bao gồm cả tác động phụ như thẻ, mẫu định kỳ và cặp chuyển. Không nhận dạng giao dịch qua số tiền và ngày.
- `lib/investment-statement-parsers/ctrader-html-parser.ts` có mã ngoài ở giao dịch đóng, vị thế mở và một số dòng tiền. `components/investment-settings/investment-statement-import-wizard.tsx` gửi các dòng, bỏ thông tin nền tảng và số tài khoản nguồn, cho phép bỏ chọn kiểm tra trùng. `lib/validators/investment.ts` nhận bản ghi tự do. `lib/investment-services/import-statement.ts` tìm trong tối đa 5.000 ghi chú, điều kiện xem trước và ghi khác nhau. Khóa HTTP ở `app/api/investment/import/commit/route.ts` chỉ nhận diện lần gửi, không nhận diện dòng trong hai sao kê khác nhau.
- `lib/money-services/transactions.ts` đọc dòng cũ trước khi mở giao dịch sửa hoặc xóa. Khóa riêng tài khoản sau đó vẫn có thể dùng số tiền cũ sai. Xét hai bên cùng sửa, hai người xóa, chuyển ngược chiều và đổi tiền tệ đúng lúc ghi bút toán đầu. `db/index.ts` ràng buộc truy vấn trong `runInWorkspace` vào cùng giao dịch. Đường gọi dịch vụ trực tiếp cần được kiểm tra riêng.

## Risks

- Không có bằng chứng xác định chiều chuyển cũ từ ngày, mã hoặc ghi chú. Một tổng bằng nhau không chứng minh số dư của từng bên đúng. Thiếu số đầu kỳ phải được báo riêng với chênh lệch xác định được.
- Bỏ qua quyền của workspace, trộn tài khoản nhập hoặc dùng chung mã ngoài giữa các nguồn có thể gây ghi nhầm hoặc bỏ sót. Báo cáo không cần ghi chú, tên chủ tài khoản hoặc nội dung sao kê.
- Cần kiểm tra cả API cũ, quyền ghi và việc thử lại sau khi khách mất kết nối. Giữ các sửa đổi giao diện đang có. Tái hiện và giữ kiểm thử lỗi trước khi sửa, gồm kiểm thử giao diện cho luồng người dùng và cả hai chế độ sáng tối.

## Open questions

1. Khách GraphQL cũ chưa có mã yêu cầu sẽ gửi giao dịch thế nào khi bật chống ghi trùng?
2. Tùy chọn nhập trùng hiện có nên xử lý thế nào khi cTrader cung cấp mã nguồn đã biết?
