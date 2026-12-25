Result: clean

Không có phát hiện mức **Critical** hay **Major**. Việc tách nhóm kiểm thử `B3` (và các ca phụ thuộc liên lô `A2`, `B1`, `C2`) trong [04-tasks.md](04-tasks.md) khớp với quyền sở hữu tệp từ Lô A đến Lô E, không làm hở bất biến cơ sở dữ liệu nào và không phá vỡ 4 phát hiện DB đã đóng trước đó.

## Xác minh việc tách kiểm thử `B3` theo ranh giới lô

- **Lô B · `B3-core` (`db/schema/{money,investment,safe-minor}.ts`, `0057`, `money-ledger.ts`, `money-account-balance.ts`):** Kiểu Drizzle tùy chỉnh trong `safe-minor.ts` giữ nguyên kiểu ứng dụng `number` nhưng đọc chuỗi `bigint` từ `postgres.js` bằng `BigInt` và kiểm tra biên `±9.007.199.254.740.991`. Nhờ giữ kiểu `number`, các module ở Lô C–E chưa chạm tới vẫn biên dịch và chạy bình thường trên dữ liệu hợp lệ, trong khi dữ liệu sai `±9007199254740993` được kiểm tra ngay tại tầng schema, ghi sổ và CLI ở Lô B.
- **Lô C · `B3-graphql-c` (`accounts`, `budgets`, `bootstrap`, `analytics`, `money-resolvers`):** Các truy vấn tổng hợp ở ngân sách, bootstrap và báo cáo nằm trong phạm vi tệp của Lô C, kiểm chứng đầy đủ việc đọc `COALESCE(SUM(...), 0)::text` kèm biên `min`/`max` để hai số vượt biên trái dấu không tự triệt tiêu.
- **Lô D · `B3-read-d` (`transactions`, `analytics-balance-series`):** Tách riêng kiểm thử đọc danh sách, chi tiết giao dịch và chuỗi số dư sang đúng lô sở hữu `transactions.ts` và `analytics-balance-series.ts`, bảo đảm lỗi `UNSAFE_STORED_MINOR` chặn toàn bộ kết quả thay vì trả thiếu dòng hay điểm.
- **Lô E · `B3-export-e` (`money-export.ts`):** Tách riêng kiểm thử đường xuất tệp sang đúng lô sở hữu `money-export.ts`, bảo đảm giao dịch đọc chỉ đọc không phát tệp dở khi gặp số vượt biên.
- **Chạy lại tổng thể sau Lô G:** Mục đóng lô bắt buộc chạy lại đủ cả `B3-core`, `B3-graphql-c`, `B3-read-d` và `B3-export-e`, loại bỏ rủi ro hồi quy chéo giữa các lô sau khi hợp đồng chung (`lib/graphql/money-resolvers.ts`, `lib/validators/money.ts`) trải qua các chỉnh sửa ở C–F.

## Xác minh các ca tách khác và bất biến DB đã đóng

- **Tách `A2-unit` / `A2-db`, `B1` / `B1-bootstrap`, `C2` / `C2-posting`:** Đều bám sát lô sở hữu mã nguồn (`scripts/` ở A, `0057` ở B, `bootstrap`/`accounts` ở C, `transactions` ở D), không tạo phụ thuộc ngược giữa các lô.
- **Không tái mở phát hiện đã đóng (`DB 1`–`DB 4`):** Thay đổi sở hữu kiểm thử không làm thay đổi thiết kế trong [03-design.md](03-design.md) về `CHECK` + trigger theo cột cho `ON DELETE SET NULL`, khóa tư vấn `pg_advisory_xact_lock` + `lock_timeout` + tách role `money_maintenance`/`money_cron`/`money_app`, cột `balance_applied`, hay thứ tự `ON DELETE` và `reset`.

---

# Vòng trước

Không còn phát hiện mức **Critical** hay **Major** nào trên thiết kế cơ sở dữ liệu sau khi đối chiếu bản cập nhật `03-design.md` và `04-tasks.md` với 4 phát hiện trước đó.

## Đánh giá khắc phục các phát hiện trước

### 1. Đã đóng · Ràng buộc `CHECK` và `ON DELETE SET NULL` trên `money_transaction`
- **Thay đổi trong thiết kế:** `03-design.md` chuyển sang `CHECK` đã xác thực cho phép `transfer_direction IS NULL` (và khi có giá trị thì bắt buộc `kind = 'transfer'`, `transfer_pair_id IS NOT NULL`, chiều `out`/`in`), kết hợp với partial unique index trên `(workspace_id, transfer_pair_id, transfer_direction) WHERE transfer_direction IS NOT NULL` và trigger `BEFORE INSERT OR UPDATE OF kind, transfer_pair_id, transfer_direction ON money_transaction FOR EACH ROW` chỉ kiểm tra khi bộ ba thay đổi thật (`IS DISTINCT FROM`).
- **Xác minh:** Dữ liệu cũ (kể cả dòng `transfer` thiếu chiều hoặc dòng cũ gắn nhầm `transfer_pair_id` nhưng `transfer_direction IS NULL`) vẫn chịu được `ON DELETE SET NULL` từ `category_id`, `merchant_id`, `recurrence_source_id` mà không làm kích hoạt trigger cột hay vấp `CHECK`. Giao dịch mới vẫn bị chặn ở tầng DB nếu thiếu cặp hoặc chiều, đổi qua lại hai loại hoặc xóa chiều đã ghi. Ca kiểm chứng `B1`, `D3` trong `04-tasks.md` bao phủ đầy đủ.

### 2. Đã đóng · Khóa đồng thời workspace, quyền vai trò (`money_app`, `money_cron`) và RLS nhiều workspace
- **Thay đổi trong thiết kế:** Bỏ `SELECT ... FOR UPDATE` trên bảng `workspace`, thay bằng khóa tư vấn phạm vi giao dịch `pg_advisory_xact_lock($1::int4, $2::int4)` dẫn xuất SHA-256 từ `money:ledger:v1:<uuid>`, sắp tăng dần theo cặp số có dấu, đặt `SET LOCAL lock_timeout = '2s'` (nếu chưa có giới hạn ngắn hơn), rồi mới `SELECT` lại quyền/tồn tại/đơn vị và luân chuyển `setWorkspaceRlsConfig` trước từng nhóm đọc/ghi. Tách rõ luồng cron: `withBypassRls` dùng `money_maintenance` chuyển `SET LOCAL ROLE money_cron` chỉ để `SELECT` lịch đến hạn, sau đó mỗi lần ghi chạy bằng `money_app` qua `runInWorkspace`. Ba bảng mới thu hồi quyền mặc định từ `PUBLIC`, `money_app`, `money_maintenance`, `money_cron`, chỉ cấp `SELECT, INSERT, DELETE` cho `money_app`.
- **Xác minh:** Không cần quyền `UPDATE` hay chính sách RLS `UPDATE` trên `workspace`, không bị giới hạn bởi `app_current_workspace_id()` khi khóa hai workspace (`clone`, trả nợ), không chặn `FOR KEY SHARE` từ khóa ngoại của các ứng dụng khác trên `workspace`, và `money_cron` không chạm vào các bảng mới hoặc đường ghi sổ. Ca kiểm chứng `B2`, `C3`, `D4` trong `04-tasks.md` bao phủ đầy đủ.

### 3. Đã đóng · Độ chính xác `bigint` khi đọc/ghi qua Drizzle và tổng hợp SQL
- **Thay đổi trong thiết kế:** Bỏ `mode: "number"` trên các cột tiền trong `db/schema/{money,investment}.ts`, thay bằng kiểu Drizzle tùy chỉnh (`db/schema/safe-minor.ts`) đọc chuỗi nguyên từ `postgres.js` bằng `BigInt`, kiểm tra biên an toàn `±9.007.199.254.740.991` trước khi chuyển sang `number` (và kiểm tra `Number.isSafeInteger` nếu driver trả `number`). Các truy vấn tổng đọc `COALESCE(SUM(...),0)::text` kèm kiểm tra `min`/`max` từng đầu vào để tránh tự triệt tiêu giá trị vượt biên. Bảng `money_balance_adjustment` có `CHECK` biên an toàn, `delta_minor <> 0` và `after_minor = before_minor + delta_minor` (không tràn `int8` khi hai số hạng nằm trong biên an toàn).
- **Xác minh:** Dữ liệu cũ vượt biên (`±9007199254740993`) không bị làm tròn ngầm về `±9007199254740992` trước khi kiểm tra và báo cáo chỉ đọc vẫn giữ được chuỗi gốc. Ca kiểm chứng `A1`, `B3` trong `04-tasks.md` bao phủ đầy đủ.

### 4. Đã đóng · Hợp đồng `money_transaction.balance_applied` và hành vi `ON DELETE` trên các bảng mới
- **Thay đổi trong thiết kế:** Bổ sung `money_transaction.balance_applied` (`boolean` nullable, mặc định `NULL`, `CHECK (balance_applied IS DISTINCT FROM false)`) vào bảng hợp đồng dữ liệu với quy ước rõ cho dữ liệu mới (`true`), thu chi cũ (`NULL`), đầu tư cũ có liên kết (`NULL` cần rà soát) và vị thế mở (chỉ có journal). Chốt rõ `money_create_request` và `investment_statement_source` không đặt FK tới `money_transaction` nên giữ nguyên khóa sau khi xóa giao dịch hoặc sửa ghi chú; `money_balance_adjustment` dùng FK ghép `(workspace_id, account_id)` tới `UNIQUE (workspace_id, id)` trên `money_account` với `ON DELETE RESTRICT`; trình tự `reset` xóa theo đúng thứ tự phụ thuộc trước khi xóa `money_account` và xóa bản ghi `http_idempotency` của route nhập sao kê theo workspace.
- **Xác minh:** Migration `0057_money_ledger_integrity.sql` đủ hợp đồng cột, ràng buộc, quyền RLS và thứ tự xóa/reset không vướng lỗi khóa ngoại. Ca kiểm chứng `B1`, `C3`, `E3`, `F1` trong `04-tasks.md` bao phủ đầy đủ.

---

## Kiểm tra các khía cạnh DB khác
- **Mức cô lập và chỉ đọc:** Script kiểm toán `recompute-money-balances.mjs` và đường xuất nhiều bảng đều mở `REPEATABLE READ READ ONLY` ngay từ đầu trước `set_config`; các truy vấn đọc danh sách/chi tiết và chuỗi số dư dùng một câu SQL duy nhất nên nhất quán theo snapshot câu lệnh trong `READ COMMITTED`.
- **Tổng kết:** Không phát sinh vi phạm mới về cô lập giao dịch, RLS/vai trò thực tế, tương thích migration từ `0056`, ràng buộc, độ chính xác tổng hợp hay đồng thời. Đủ điều kiện chuyển bước tiếp theo theo quy trình của parent.

---

# Kết quả vòng trước

Các phát hiện mức **Major** dưới đây chặn triển khai an toàn trên PostgreSQL 18 và cần cập nhật trong `03-design.md` (và `04-tasks.md` nếu đổi phạm vi kiểm thử) trước khi viết migration `0057_money_ledger_integrity.sql`.

---

## 1. Major · Ràng buộc `CHECK (...) NOT VALID` trên `money_transaction.transfer_direction` sẽ làm gãy `ON DELETE SET NULL` và mọi `UPDATE` trên dữ liệu chuyển tiền cũ

- **Bất biến bị ảnh hưởng:** Khả năng tương thích khi nâng cấp từ migration `0056` và tính toàn vẹn quan hệ khóa ngoại của `money_transaction`.
- **Vấn đề trong gói thiết kế:**
  - `03-design.md` yêu cầu: *"CHECK dạng NOT VALID có điều kiện tường minh IS NOT NULL cho transfer mới để giữ dữ liệu cũ"*.
  - Trong PostgreSQL 18, `CHECK (...) NOT VALID` chỉ bỏ qua bước quét bảng lúc chạy `ALTER TABLE`, nhưng **vẫn kiểm tra trên mọi lệnh `INSERT` và `UPDATE` về sau**.
  - Trong `db/schema/money.ts`, `moneyTransaction` có ba khóa ngoại dùng `{ onDelete: "set null" }`: `categoryId` (`moneyCategory.id`), `merchantId` (`moneyMerchant.id`) và `recurrenceSourceId` (`moneyRecurrentTemplate.id`).
- **Ví dụ lỗi cụ thể:**
  - Một workspace nâng cấp từ `0056` có dòng chuyển tiền cũ `kind = 'transfer'`, `transfer_direction IS NULL` và có gắn `category_id` hoặc `merchant_id`.
  - Khi người dùng xóa danh mục (`money_category`) hoặc đối tác (`money_merchant`) đó, PostgreSQL tự chạy `UPDATE money_transaction SET category_id = NULL`. Lệnh `UPDATE` này kích hoạt lại `CHECK` `NOT VALID` trên dòng cũ và ném lỗi `23514` (vi phạm `CHECK`), khiến thao tác xóa danh mục/đối tác bị lỗi dù người dùng không hề sửa giao dịch cũ.
  - Ngược lại, nếu nới `CHECK` thành cho phép `kind = 'transfer' AND transfer_direction IS NULL`, DB sẽ không chặn được mã mới ghi thiếu chiều chuyển.
- **Hướng sửa bắt buộc:**
  - Dùng `CHECK` đã xác thực cho tính nhất quán cấu trúc mà vẫn dung nạp dòng cũ (`(kind <> 'transfer' AND transfer_pair_id IS NULL AND transfer_direction IS NULL) OR (kind = 'transfer' AND (transfer_direction IS NULL OR (transfer_pair_id IS NOT NULL AND transfer_direction IN ('out', 'in'))))`; chỉ dùng `NOT VALID` nếu có khả năng tồn tại dòng không phải `transfer` cũ còn `transfer_pair_id`).
  - Thực thi quy tắc bắt buộc `transfer_pair_id IS NOT NULL` và `transfer_direction IN ('out', 'in')` cho giao dịch mới bằng trigger `BEFORE INSERT OR UPDATE OF kind, transfer_pair_id, transfer_direction ON money_transaction`: chặn mọi `INSERT` thiếu hai cột này và chặn `UPDATE` khi một trong ba cột đổi (hoặc khi `OLD.transfer_direction IS NOT NULL`), nhưng **không** kích hoạt khi `ON DELETE SET NULL` chỉ cập nhật `category_id`, `merchant_id`, `recurrence_source_id` hay `notes`.
- **Kiểm thử hồi quy (`lib/money-ledger-db.test.ts` · `B1` / `D3`):**
  - Trên DB nâng cấp từ `0056` có dòng `kind = 'transfer'`, `transfer_direction IS NULL` đang tham chiếu `money_category`, `money_merchant` và `money_recurrent_template`: (1) `INSERT` dòng `transfer` mới thiếu `transfer_direction` hoặc `transfer_pair_id` phải thất bại ở mức SQL; (2) xóa danh mục, đối tác hoặc mẫu lịch đó (`ON DELETE SET NULL`) phải thành công và giữ `transfer_direction` là `NULL`.

---

## 2. Major · Khóa `workspace` bằng `SELECT ... FOR UPDATE` xung đột với quyền vai trò thật (`money_app`, `money_cron`), RLS hai workspace và khóa FK của các app khác

- **Bất biến bị ảnh hưởng:** Cô lập quyền theo vai trò và RLS (`D03`), trình tự khóa đồng thời hai workspace (`clone`), và không gây nghẽn/deadlock chéo giữa các ứng dụng cùng dùng bảng `workspace`.
- **Vấn đề trong gói thiết kế:**
  - `03-design.md` chọn: *"khóa bản ghi workspace bằng `SELECT ... FOR UPDATE` trong câu lệnh riêng ... Nếu thao tác liên quan hai workspace như clone hay trả nợ, khóa các workspace liên quan theo UUID tăng dần ... sinh lịch và ghi đầu tư phải tuân cùng thứ tự"* đồng thời *"Giới hạn quyền money_app theo thao tác cần thiết... Không cấp quyền cho cron"*.
  - **1) Quyền `UPDATE` và chính sách RLS trên `workspace`:** Trong PostgreSQL 18, `SELECT ... FOR UPDATE` (và cả `FOR NO KEY UPDATE`) đòi hỏi quyền **`UPDATE`** trên bảng `workspace` và phải đi qua **chính sách RLS `UPDATE`** của `workspace`. Nếu `money_app` bị giới hạn chỉ `SELECT` (hoặc chính sách RLS `UPDATE` của `workspace` chỉ cho `owner` trong khi `db/schema/workspace.ts` cho phép `member` được cấp quyền `'money'` qua `workspace_member_app`), hoặc khi `money_cron` (`withBypassRls` trong `db/index.ts`, vốn `NOT rolsuper AND NOT rolbypassrls`) chạy luồng `sinh lịch`, lệnh `SELECT ... FOR UPDATE` trên `workspace` sẽ thất bại do thiếu quyền hoặc khóa 0 dòng.
  - **2) Khóa hai workspace dưới RLS đơn giá trị:** `app_current_workspace_id()` chỉ giữ một UUID tại một thời điểm. Nếu chưa đổi `app.workspace_id` theo từng bước trước khi khóa từng workspace theo UUID tăng dần, lệnh khóa workspace còn lại sẽ không thấy dòng để khóa.
  - **3) Chặn khóa `FOR KEY SHARE` sang các app khác:** `db/schema/workspace.ts` liệt kê `WORKSPACE_APP_KEYS = ["money", "notes", "tasks", "baby", "foods"]`, đều có FK `workspace_id REFERENCES workspace(id)`. `FOR UPDATE` trên `workspace` xung đột với `FOR KEY SHARE` mà PostgreSQL tự lấy khi kiểm tra FK lúc chèn/sửa dữ liệu ở `notes`, `tasks`, `baby`, `foods` hoặc `workspace_member`, làm treo các app này khi Money chạy nhập lô lớn (hơn 5.000 dòng ở `G1`) và dễ tạo deadlock khác thứ tự khóa.
- **Hướng sửa bắt buộc:**
  - Thay `SELECT ... FOR UPDATE` trên `workspace` bằng khóa tư vấn phạm vi giao dịch `pg_advisory_xact_lock` (ví dụ hai khóa `int4` dẫn xuất tất định từ `'money'` + `workspace_id`, tôn trọng `lock_timeout` và phát hiện deadlock của PostgreSQL): không cần quyền `UPDATE` hay chính sách RLS `UPDATE` trên `workspace`, không bị giới hạn tầm nhìn RLS khi khóa hai workspace theo thứ tự UUID tăng dần, và không chặn `FOR KEY SHARE` của các app khác.
  - Vẫn giữ bước `SELECT` xác minh tồn tại và quyền từng workspace dưới `setWorkspaceRlsConfig`, đồng thời nêu rõ tập `GRANT` và RLS áp dụng cho `money_app` và `money_cron` (bảo đảm luồng `sinh lịch` chạy bằng `money_cron` không chạm vào các bảng mới mà cron không được cấp quyền như `money_create_request`, `money_balance_adjustment`, `investment_statement_source`).
- **Kiểm thử hồi quy (`lib/money-ledger-db.test.ts` · `B2`, `C3`, `D4`):**
  - Kiểm thử ghi Money dưới tài khoản role `money_app` thật với người dùng `member` (chỉ có bản ghi trong `workspace_member_app` với `appKey = 'money'`), chạy `sinh lịch` dưới `money_cron`, chạy `clone` giữa hai workspace theo cả hai chiều UUID (`A < B` và `B < A`), và chèn một dòng có FK `workspace_id` ở bảng ngoài Money trong lúc giao dịch Money đang giữ khóa workspace để xác nhận không bị chặn và không deadlock.

---

## 3. Major · `db/schema/money.ts` đang dùng `bigint(..., { mode: "number" })`, tự làm tròn số nguyên vượt biên trước khi ứng dụng kịp báo lỗi

- **Bất biến bị ảnh hưởng:** Độ chính xác tuyệt đối ±`9.007.199.254.740.991` (`D01`, `B3`) và không làm tròn dữ liệu cũ vượt biên (`A1`).
- **Vấn đề trong gói thiết kế:**
  - `03-design.md` yêu cầu: *"Tính tổng, delta, số dư và các bước trung gian bằng bigint rồi kiểm tra trước khi trả JSON hoặc lưu... Giá trị cũ không an toàn phải báo lỗi rõ, không làm tròn khi đọc, xuất tệp hoặc nhập"*.
  - Tuy nhiên, `db/schema/money.ts` hiện khai báo `moneyAccount.balanceMinor`, `moneyTransaction.amountMinor`, `moneyTransactionInvestment.unitPriceMinor` và `moneyBudget.limitAmountMinor` bằng `bigint(..., { mode: "number" })`, và `03-design.md` chưa quy định việc bỏ `mode: "number"` trên schema Drizzle.
- **Ví dụ lỗi cụ thể:**
  - Với `mode: "number"`, Drizzle chạy `Number(rawString)` ngay khi đọc dòng từ `postgres.js`. Nếu dòng lịch sử lưu `9007199254740993` (ca biên trong `A1` và `B3`), `Number("9007199254740993")` tự làm tròn thành `9007199254740992` trước khi hàm kiểm tra nhận được giá trị; `Number.isSafeInteger(9007199254740992)` vẫn trả `true`, làm mất phát hiện lỗi vượt biên khi đọc và xuất tệp.
- **Hướng sửa bắt buộc:**
  - Bắt buộc chuyển toàn bộ cột tiền `bigint` trong `db/schema/money.ts` (kể cả `opening_balance_minor`, `money_balance_adjustment` và các cột `bigint` tiền tương ứng ở `investment`) sang `{ mode: "bigint" }` hoặc custom column type đọc bằng `BigInt(value)` và ném lỗi rõ nếu ngoài `[-9007199254740991n, 9007199254740991n]`.
  - Mọi truy vấn `SUM(...)` / `COALESCE(SUM(...), 0)` phải đọc dưới dạng `bigint`/chuỗi rồi kiểm tra biên trước khi chuyển sang `number`. Bổ sung `CHECK` biên số nguyên an toàn trực tiếp cho bảng mới `money_balance_adjustment` (`before_minor`, `delta_minor`, `after_minor`).
- **Kiểm thử hồi quy (`lib/money-ledger-db.test.ts` · `B3`):**
  - Chèn bằng SQL trực tiếp các giá trị `9007199254740993` và `-9007199254740993` vào `money_account.balance_minor` và `money_transaction.amount_minor`; xác nhận thao tác đọc danh sách/chi tiết, xuất tệp và tính số dư qua Drizzle đều ném lỗi vượt biên thay vì trả `±9007199254740992`, đồng thời xác nhận biên `±9007199254740991` hoạt động chính xác.

---

## 4. Major · Thiếu đặc tả hợp đồng lược đồ cho `money_transaction.balance_applied` và hành vi `ON DELETE` trên các bảng mới

- **Bất biến bị ảnh hưởng:** Tính đầy đủ của migration `0057_money_ledger_integrity.sql`, quy tắc giữ khóa chống trùng sau xóa (`D04`, `D05`) và phân tách tác động đầu tư (`E3`, `A2`).
- **Vấn đề trong gói thiết kế:**
  - Mục `P0 · Investments` đưa ra cột mới `money_transaction.balance_applied` (nullable, gán `true` khi ghi mới), nhưng bảng hợp đồng dữ liệu tại `P0 · Dữ liệu và nâng cấp` và `db/schema/money.ts` lại **bỏ sót** cột này, chưa chốt rõ ngữ nghĩa của `NULL` vs `false` cho dòng đầu tư không phát sinh tiền (như mở vị thế) so với dòng thu chi thông thường.
  - Ngoài ra, `money_create_request` (*"Giữ mã sau khi xóa giao dịch"*) và `investment_statement_source` (*"Giữ mã qua sửa ghi chú và xóa riêng lẻ theo D05"*) chưa chốt có FK tới `money_transaction(id)` hay không và dùng `ON DELETE` gì; `money_balance_adjustment` cũng chưa nêu `ON DELETE` cho FK ghép `(workspace_id, account_id)` khi chạy `workspace-reset` hoặc xóa tài khoản.
- **Ví dụ lỗi cụ thể:**
  - Nếu lập trình viên lô B tạo FK `money_create_request.transaction_id REFERENCES money_transaction(id) ON DELETE CASCADE` (theo thói quen bảng phụ), khi xóa giao dịch thì bản ghi chống trùng bị xóa theo và lần gửi lại sẽ tạo giao dịch mới thay vì trả `CONFLICT` (`F1`). Nếu để mặc định `ON DELETE RESTRICT`, thao tác xóa giao dịch (`D1`, `E3`) sẽ thất bại do vướng khóa ngoại.
- **Hướng sửa bắt buộc:**
  - Bổ sung `money_transaction.balance_applied` (`boolean`, nullable, mặc định `NULL`) vào bảng hợp đồng dữ liệu ở `03-design.md` với quy ước dứt khoát cho mọi giá trị (`true`: đã cộng/trừ vào `money_account.balance_minor`; `NULL`: dữ liệu cũ — dòng thu chi thường giữ nguyên, dòng có liên kết `money_transaction_investment` đánh dấu cần rà soát; `false` nếu có: không tác động số dư).
  - Chốt rõ hành vi khóa ngoại cho các bảng mới: `money_create_request.transaction_id` để nullable với `ON DELETE SET NULL` (hoặc không đặt FK mà tra cứu tồn tại theo UUID) để khi xóa giao dịch vẫn giữ khóa và nhận biết trạng thái đã xóa trả `CONFLICT`; `investment_statement_source` không phụ thuộc `ON DELETE CASCADE` từ `money_transaction`; `money_balance_adjustment` đặt `ON DELETE RESTRICT` trên `(workspace_id, account_id)` (đồng nhất với `money_transaction.account_id`) và xóa tường minh theo thứ tự trong `workspace-reset`.
- **Kiểm thử hồi quy (`lib/money-ledger-db.test.ts` · `B1`, `C3`, `E3`, `F1`):**
  - Xác nhận migration `0057` tạo đúng cột `balance_applied`; xóa `money_transaction` có `clientRequestId` vẫn giữ `money_create_request` và trả `CONFLICT` khi gửi lại; xóa dòng đầu tư hợp lệ vẫn giữ `investment_statement_source`; `workspace-reset` xóa sạch cả ba bảng mới của đúng workspace mục tiêu mà không vướng lỗi khóa ngoại.
