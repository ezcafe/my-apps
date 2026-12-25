# Skim

**Result:** done

## Findings

- `lib/money-account-balance.ts` sắp xếp theo ngày, thời điểm ghi và mã dòng. Khi thiếu cặp, hàm tính lại coi dòng còn lại là tiền ra. Xóa chỉ xóa một dòng. `lib/analytics-balance-series.ts` cũng xử lý cặp.
- `lib/money-services/transactions.ts` có đường ghi trực tiếp. Cần rà thêm nhập dữ liệu, giao dịch định kỳ, trả nợ, hoạt động đầu tư và nhập sao kê. `lib/money-import.ts` cũng ghi số dư tài khoản.
- `app/api/workspace/currency/route.ts` và `lib/money-services/workspace-money.ts` có hai đường đổi tiền tệ. Phải kiểm tra cả hai.
- `db/schema/money.ts`, GraphQL và `components/money-transaction-form.tsx` là các nơi cần giữ hợp đồng đọc ghi nhất quán. Các thay đổi giao diện có sẵn trong cây làm việc phải được giữ nguyên.
