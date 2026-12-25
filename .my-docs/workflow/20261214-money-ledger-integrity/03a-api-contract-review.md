Result: clean

# Rà soát hợp đồng API (`api-contract-review`)

Không có lỗ hổng **Critical** hoặc **Major** nào mới hoặc mở lại sau khi tách nhóm kiểm thử `B3` theo ranh giới lô B–E trong [kế hoạch thực hiện](04-tasks.md). Hợp đồng API trong [thiết kế](03-design.md) và toàn bộ 5 phát hiện đã đóng ở vòng trước vẫn giữ nguyên giá trị.

## Xác nhận phần tách kiểm thử `B3` theo từng lô

| Ca tách | Lô sở hữu | Phạm vi API / hợp đồng được phủ | Đối chiếu với phát hiện API 2 & quyền sở hữu tệp |
|---|---|---|---|
| `B3-core` | **Lô B** | `db/schema/{money,investment,safe-minor}.ts`, `lib/money-service-error.ts`, `lib/{money-ledger,money-account-balance,money-minor,format-money}.ts` | Khớp quyền sở hữu Lô B. Phủ đọc/ghi/tổng ở tầng schema, `BigInt` biên `±MAX_SAFE_INTEGER`, `3.000.000.000 VND`, `USD 1.01`, và dữ liệu cũ vượt biên (`±9007199254740993`). |
| `B3-graphql-c` | **Lô C** | `lib/graphql/{money-typeDefs,money-resolvers,map-service-error}.ts`, `lib/validators/money.ts`, `lib/money-services/{accounts,bootstrap,budgets,analytics}.ts` | Khớp quyền sở hữu Lô C (nơi đặt `money-typeDefs` và `budgets.ts`). Phủ chuyển scalar `BigInt` cho tài khoản và ngân sách 3 tỷ, từ chối đầu vào sai định dạng/vượt biên, và lỗi `UNSAFE_STORED_MINOR` toàn truy vấn khi đọc `bootstrap`, danh sách tài khoản, `analytics` (kể cả hai số sai bù trừ nhau). |
| `B3-read-d` | **Lô D** | `lib/money-services/transactions.ts`, `lib/analytics-balance-series.ts` | Khớp quyền sở hữu Lô D. Phủ đầu vào `BigInt` khi tạo/sửa giao dịch qua GraphQL và lỗi toàn phần (không trả thiếu dòng hoặc điểm) khi đọc danh sách giao dịch, chi tiết giao dịch, chuỗi số dư. |
| `B3-export-e` | **Lô E** | `lib/money-export.ts` (cùng `E3` cho `lib/validators/investment.ts` và `app/api/investment/activities/`) | Khớp quyền sở hữu Lô E. Phủ lỗi đọc số sai không xuất tệp dở ở `money-export.ts`; `E3` tiếp tục phủ kiểm tra số nguyên an toàn cho `unitPriceMinor`, `amountMinor`, `feeMinor` ở REST đầu tư. |

- **Tính liên tục của bộ kiểm thử:** Các lô C, D, E dùng lại dữ liệu biên của `B3-core`, và mục đóng lô bắt buộc chạy lại đủ cả bốn phần (`B3-core`, `B3-graphql-c`, `B3-read-d`, `B3-export-e`) sau Lô G, đảm bảo không có khoảng trống giữa các ranh giới lô.
- **Các phát hiện đã đóng trước đó (`API 1`, `API 3`, `API 4`, `API 5`):** Việc đổi phạm vi sở hữu bài kiểm thử `B3` không làm thay đổi hợp đồng hay quyền sở hữu tệp nguồn của các ca `B2`, `C2`, `D2–D4`, `F1–F2`, `G1–G2`, `U1–U7`; không có bất biến nào bị phá vỡ.

---

# Vòng trước

# Rà soát hợp đồng API (`api-contract-review`)

Không còn lỗ hổng **Critical** hoặc **Major** nào mở trong [thiết kế](03-design.md) và [kế hoạch kiểm thử](04-tasks.md). Tất cả 5 phát hiện từ lần rà soát trước đã được đóng đầy đủ và có ca kiểm thử hồi quy tương ứng.

## Đối chiếu các phát hiện trước

| Mã | Trạng thái | Căn cứ đóng trong thiết kế và kiểm thử |
|---|---|---|
| **API 1** (Critical) | **Đã đóng** | `investmentImportCommitBodySchema` đã bổ sung `platform`, `source: {brokerOrPlatform, accountNumber}` (bắt buộc khi có `externalId` cTrader, trả `400 MISSING_SOURCE` nếu thiếu), thay `z.record(...)` bằng schema từng dòng theo `NormalizedTradeRow`/`NormalizedPositionRow`/`NormalizedCashMoveRow` giới hạn tối đa 10.000 dòng trong 256 KiB, kiểm tra toàn bộ trước khi giữ `Idempotency-Key`. Tách loại trừ sang `excludedRows: [{type, externalId}]` và từ chối `400` nếu `excludedExternalIds` cũ mơ hồ hoặc gửi cả hai dạng. Phủ bởi ca `G1`, `G2`. |
| **API 2** (Major) | **Đã đóng** | Đã đưa cả `MoneyBudgetCreateInput.limitAmountMinor` và `MoneyBudgetUpdateInput.limitAmountMinor` sang scalar `BigInt`, chốt quy tắc nhận số nguyên JSON an toàn và chuỗi nguyên thập phân chuẩn (`0` hoặc `-?[1-9][0-9]*`), nêu rõ thay đổi cho biến `$amount: Int!` thành `BigInt!`. Các trường `unitPriceMinor`, `amountMinor`, `feeMinor` ở đầu tư dùng chung kiểm tra số nguyên an toàn. Khi đọc dữ liệu cũ vượt biên an toàn, toàn bộ trường truy vấn liên quan trả `CONFLICT` / `NEEDS_RECONCILIATION` (`UNSAFE_STORED_MINOR`), không trả danh sách thiếu dòng. Phủ bởi ca `B3`, `E3`. |
| **API 3** (Major) | **Đã đóng** | `PATCH /api/workspace/currency` bỏ SQL riêng để ủy quyền chung cho `patchWorkspaceCurrency`, kiểm tra `assertWorkspaceAppAccess(userSub, workspaceId, "money")` trước và sau khi chờ khóa (trả `403` nếu thiếu quyền), giữ `{workspaceId, defaultCurrency}` khi thành công và giữ nguyên API múi giờ. Đã chuẩn hóa lớp `MoneyServiceError` (`code`, `reason`, `retryable`) ánh xạ thống nhất giữa `map-service-error.ts` (GraphQL extensions) và REST (`{error, code, details: {reason, retryable}}`), gồm `400`, `401/403`, `404`, `409` (`CONFLICT` / `NEEDS_RECONCILIATION`) và `503` (`LOCK_TIMEOUT`, `retryable=true` sau rollback). Phủ bởi ca `B2`, `C2`. |
| **API 4** (Major) | **Đã đóng** | Đọc danh sách `moneyTransactions` và chi tiết `moneyTransaction` chạy bằng **một câu SQL** với các CTE tách riêng cho dòng phân trang, cặp chuyển tiền, thẻ và `total` (tránh lệch ảnh dữ liệu `READ COMMITTED`), chuỗi số dư dùng một câu SQL riêng, xuất nhiều bảng dùng `REPEATABLE READ READ ONLY`. Đã chốt tên trường JSON (`transferPairId`, `fromAccountId`, `toAccountId`, `transferDirection`, `needsReview`, `reviewReason`), trường `MoneyAccountUpdateInput.expectedBalanceMinor: BigInt`, và quy tắc phân trang theo dòng gốc kết hợp gom cặp trên UI bằng `transferPairId` không null. Phủ bởi ca `D2`, `D3`, `U2`. |
| **API 5** (Major) | **Đã đóng** | `MoneyTransactionCreateInput.clientRequestId` từ chối chuỗi toàn khoảng trắng sau `trim()`, khóa `(workspace_id, user_sub, client_request_id)` băm SHA-256 đầy đủ mọi trường tạo (gồm `recurrence`, `excludeFromAnalyticsAndBudget`, `tagIds`, `tagNames`), trả `JSONObject` hiện tại của dòng đơn hoặc dòng `out` khi replay và trả `REQUEST_CHANGED`/`REQUEST_DELETED` khi sai khác hoặc đã xóa. `moneyRecurrenceGenerate` giữ chữ ký `expectedNextRunAt: String` để tương thích biến, bắt buộc ISO UTC hợp lệ ở dịch vụ (`BAD_REQUEST` nếu thiếu/sai) và trả `CONFLICT/SLOT_CHANGED` khi slot cũ/đã chạy. `/api/investment/import/commit` bắt buộc `Idempotency-Key` cho phiên ứng dụng, khóa theo `(workspace, userSub, route)`, băm SHA-256 body gốc với hạn 24 giờ, trả `409` khi đang xử lý hoặc lệch body, và hoàn trả nguyên status/body kèm `Idempotency-Replayed: true` khi khớp. Phủ bởi ca `D4`, `F1`, `F2`, `G1`, `U6`, `U7`. |

---

# Kết quả vòng trước

# Rà soát hợp đồng API (`api-contract-review`)

Tìm thấy **1 lỗ hổng Critical** và **4 lỗ hổng Major** trong thiết kế `03-design.md` và hợp đồng API hiện có. Cần cập nhật thiết kế và đặc tả hợp đồng trước khi chốt Lô C–G.

---

## 1. [Critical] Hợp đồng `investmentImportCommitBodySchema` thiếu nguồn cTrader, chưa kiểm tra dòng trước `Idempotency-Key`, và `excludedExternalIds` gộp nhầm khác loại

- **Bất biến bị ảnh hưởng:** Phạm vi nguồn cTrader theo `(workspace, 'ctrader', băm nguồn, type, externalId)` (D03, D05) và tính bất biến của kiểm tra đầu vào trước khi giữ khóa `Idempotency-Key`.
- **Ví dụ từ gói tài liệu:**
  - Trong `lib/validators/investment.ts`, `investmentImportCommitBodySchema` chỉ có `moneyAccountId`, `autoCreateMissingInstruments`, `skipDuplicates`, `trades`, `positions`, `cashMoves`, `excludedExternalIds` — **không có `platform` và thông tin tài khoản nguồn** (nhà môi giới, số tài khoản). Vì `z.object(...)` mặc định loại bỏ trường ngoài schema, dữ liệu `platform` và nguồn mà form gửi lên `/api/investment/import/commit` sẽ bị Zod cắt mất trước khi vào dịch vụ.
  - Các mảng `trades`, `positions`, `cashMoves` dùng `z.array(z.record(z.string(), z.unknown()))` không giới hạn kích thước và không kiểm tra kiểu, độ dài, `amountMinor` tại schema trước bước giữ `Idempotency-Key` (trái với `03-design.md` mục P1 cTrader).
  - `excludedExternalIds: z.array(z.string()).optional()` chỉ gửi chuỗi `externalId` trần. Nếu tệp có một dòng `trade` và một dòng `cash` trùng `externalId` (như ca `G2`), loại một dòng sẽ loại nhầm dòng thuộc loại còn lại.
- **Sửa bắt buộc:**
  1. Bổ sung vào `investmentImportCommitBodySchema` trường `platform` (enum phân biệt `ctrader` và nguồn khác) cùng trường định danh nguồn bắt buộc khi có dòng mang `externalId` trên `ctrader` (trả lỗi `400`/`422`, không hạ xuống dòng thiếu mã).
  2. Thay `z.record(z.string(), z.unknown())` bằng schema tường minh cho từng loại dòng (`trades`, `positions`, `cashMoves`) có kiểm tra kiểu, độ dài chuỗi, `amountMinor` trong biên an toàn và giới hạn số phần tử `.max(...)` trước khi nhận `Idempotency-Key`.
  3. Đổi cơ chế loại trừ sang cặp `(type, externalId)` (ví dụ `{ type: "trade" | "position" | "cash", externalId: string }`) hoặc đối chiếu tương thích ngược có phạm vi theo loại.
- **Kiểm thử hồi quy:** Mở rộng `G1`, `G2`: gửi `commit` thiếu thông tin nguồn khi có `externalId` phải trả lỗi ngay và không chiếm `Idempotency-Key`; loại trừ một `externalId` ở `cash` không được làm rớt dòng `trade` cùng `externalId`.

---

## 2. [Major] Giới hạn kiểu số ở API bỏ sót ngân sách (`Int` 32-bit) và đơn vị nhỏ của đầu tư (`z.number().int()`)

- **Bất biến bị ảnh hưởng:** Toàn vẹn số nguyên an toàn `±9.007.199.254.740.991` trên mọi đầu vào/ra tiền tệ (D01, ca `B3`, `E3`).
- **Ví dụ từ gói tài liệu:**
  - Trong `moneyTypeDefs`, `MoneyBudgetCreateInput.limitAmountMinor: Int!` và `MoneyBudgetUpdateInput.limitAmountMinor: Int` vẫn là `Int` 32-bit (tối đa `2.147.483.647`), nhưng mục "Số tiền" của `03-design.md` chỉ nêu chuyển sang scalar `BigInt` cho "tiền giao dịch và số dư", bỏ sót ngân sách (`3.000.000.000 VND` sẽ lỗi ở tầng GraphQL).
  - Việc đổi `MoneyTransactionCreateInput.amountMinor`, `MoneyTransactionUpdateInput.amountMinor`, `MoneyAccountCreateInput.balanceMinor`, `MoneyAccountUpdateInput.balanceMinor` từ `Int` sang `BigInt` chưa quy định rõ quy tắc chuyển đổi đầu vào (chấp nhận cả số nguyên JSON trong biên an toàn và chuỗi số nguyên hay chỉ một dạng) để tránh gãy biến GraphQL typed ở client.
  - Trong `lib/validators/investment.ts`, các trường `unitPriceMinor`, `amountMinor`, `feeMinor` ở `investmentActivityCreateSchema`, `investmentActivityUpdateSchema`, `investmentActivityCloseSchema`, `investmentActivityRealizeSchema` và `investmentActivityCashMoveSchema` chỉ dùng `z.number().int()`. Trong JS, `9007199254740993` hoặc `1e20` vẫn vượt qua `Number.isInteger` nhưng mất độ chính xác trước khi chạm tầng Money.
  - `03-design.md` yêu cầu báo lỗi rõ với giá trị cũ không an toàn khi đọc, nhưng chưa chốt hành vi của các truy vấn danh sách dùng `JSONObject!` (`moneyBootstrap`, `moneyAccounts`, `moneyTransactions`): báo lỗi cả truy vấn hay đánh dấu lỗi từng bản ghi.
- **Sửa bắt buộc:**
  1. Đưa cả `MoneyBudgetCreateInput.limitAmountMinor` và `MoneyBudgetUpdateInput.limitAmountMinor` (cùng `BigInt` trong `money-finance-typeDefs` nếu có cột `*_minor`) vào danh sách đổi sang scalar `BigInt`, đồng thời nêu rõ quy tắc parse `BigInt` scalar (từ chối số thập phân, `NaN`, ngoài `±9.007.199.254.740.991`).
  2. Thay `z.number().int()` cho mọi trường `*_Minor` trong `lib/validators/investment.ts` bằng helper Zod kiểm tra `Number.isSafeInteger` (trong `[-9007199254740991, 9007199254740991]`).
  3. Chốt hợp đồng khi gặp dòng cũ vượt biên an toàn trong truy vấn đọc danh sách.
- **Kiểm thử hồi quy:** Bổ sung vào `B3` và `E3` ca tạo/sửa ngân sách `3.000.000.000 VND`, gửi `unitPriceMinor`/`amountMinor`/`feeMinor` vượt `MAX_SAFE_INTEGER` ở REST Investments phải bị chặn `400`/`422`.

---

## 3. [Major] Điểm cuối đổi tiền tệ REST/GraphQL chưa dùng chung dịch vụ khóa và thiếu phân loại lỗi có kiểu (typed errors)

- **Bất biến bị ảnh hưởng:** Khóa ghi theo workspace, kiểm tra quyền ghi và mã lỗi nhất quán giữa REST và GraphQL (D01, D03).
- **Ví dụ từ gói tài liệu:**
  - `app/api/workspace/currency/route.ts` (`PATCH`) hiện tự kiểm tra `workspaceMember` rồi chạy thẳng `db.update(workspace)` mà không gọi `patchWorkspaceCurrency` trong `lib/money-services/workspace-money.ts`, không khóa workspace, không kiểm tra bút toán/điều chỉnh/số dư khác 0 và không trả `409`.
  - Trong `lib/money-services/workspace-money.ts`, `patchWorkspaceCurrency` và `patchWorkspaceTimezone` chỉ kiểm tra có dòng trong `workspaceMember` (chưa xác minh quyền ghi / `assertWorkspaceAppAccess` như mục 1 của trình tự ghi trong `03-design.md`), và ném lỗi dạng `new Error("FORBIDDEN")`, `new Error("Source and target must differ")`, `new Error("Validation failed")`.
  - `03-design.md` dùng chung `CONFLICT` / `409` cho nhiều tình huống khác nhau (xung đột `expectedBalanceMinor`, đổi tiền tệ khi đã có giao dịch, trùng `clientRequestId` khác nội dung, cặp cũ thiếu chiều, sai lệch đa tiền tệ cần đối chiếu) và yêu cầu "báo lỗi thử lại an toàn" khi hết thời gian chờ khóa, nhưng chưa định nghĩa bảng mã lỗi chuẩn cho `lib/graphql/map-service-error.ts` và REST.
- **Sửa bắt buộc:**
  1. Định nghĩa hợp đồng lỗi có kiểu dùng chung (ví dụ lớp `MoneyServiceError` với mã tường minh: `VALIDATION_ERROR` -> 400, `FORBIDDEN` -> 403, `NOT_FOUND` -> 404, `CONFLICT` -> 409, `NEEDS_RECONCILIATION` -> 409 kèm mã chi tiết, `LOCK_TIMEOUT` -> 503 thử lại an toàn), ánh xạ thống nhất ở `map-service-error.ts` và mọi route REST.
  2. Chốt rõ trong `03-design.md` rằng `PATCH /api/workspace/currency` ủy quyền hoàn toàn cho dịch vụ chung và xác minh quyền ghi trên đúng `workspaceId` nhận được.
- **Kiểm thử hồi quy:** Ca `C2`, `B2`: thử đổi tiền tệ qua cả REST và GraphQL bằng tài khoản chỉ đọc (phải trả `403`/`FORBIDDEN`), khi đã có bút toán (phải trả `409`/`CONFLICT`), và mô phỏng hết thời gian chờ khóa trả mã lỗi thử lại an toàn.

---

## 4. [Major] Đọc phân trang `moneyTransactions` chưa khóa ảnh dữ liệu `READ COMMITTED` và thiếu hợp đồng trường cặp/rà soát

- **Bất biến bị ảnh hưởng:** Tính nhất quán giữa hai đầu cặp chuyển tiền và hiển thị trạng thái cần rà soát khi lọc hoặc phân trang (D01, D02).
- **Ví dụ từ gói tài liệu:**
  - `03-design.md` ghi rõ PostgreSQL 18 dùng "ảnh dữ liệu theo câu lệnh" (chế độ `READ COMMITTED`) và yêu cầu "Đọc đủ cặp theo lô cùng ảnh dữ liệu dù lọc một tài khoản hoặc phân trang". Tuy nhiên thiết kế chưa bắt buộc gom truy vấn phân trang và truy vấn nạp đầu cặp còn lại vào **một câu lệnh SQL duy nhất (CTE/join)** hoặc giao dịch `REPEATABLE READ READ ONLY`. Nếu tách thành 2 câu `SELECT` dưới `READ COMMITTED`, một lệnh sửa/xóa cặp hoàn tất giữa 2 câu `SELECT` sẽ làm đầu cặp đọc ra bị lệch hoặc bị gắn nhầm trạng thái hỏng.
  - `moneyTypeDefs` trả `MoneyTransactionConnection.data: [JSONObject!]!` và `MoneyAccountUpdateInput` chưa có đặc tả tên trường chính thức cho `transferPairId`, `transferDirection`, `fromAccountId`, `toAccountId`, trạng thái cần rà soát (`needsReview` / lý do), cũng như `expectedBalanceMinor: BigInt` trên `MoneyAccountUpdateInput`. Ngoài ra chưa chốt cách phân trang theo từng dòng (`page`, `nextCursor`, `hasMore`) khi giao diện gom nhóm theo `transferPairId` qua hai trang liên tiếp.
- **Sửa bắt buộc:**
  1. Quy định rõ mọi thao tác đọc nối cặp/số dư phải chạy trong một câu lệnh SQL hoặc giao dịch `REPEATABLE READ READ ONLY` để đảm bảo cùng một ảnh dữ liệu.
  2. Chốt rõ tên trường đầu ra trong `JSONObject` của `moneyTransactions`/`moneyTransaction` (bao gồm cờ và lý do rà soát), tên trường đầu vào `expectedBalanceMinor` trên `MoneyAccountUpdateInput`, và quy ước `page`/`hasMore`/`nextCursor` tính theo dòng gốc trong khi phía client gom cặp bằng `transferPairId`.
- **Kiểm thử hồi quy:** Ca `D2`, `D3`, `U2`: đọc `moneyTransactions` có lọc một tài khoản song song với lệnh sửa/xóa cặp ở kết nối thứ hai không bao giờ trả cặp lệch đầu; kiểm tra cặp cắt qua ranh giới trang (`pageSize`) vẫn nạp đủ thông tin hai đầu.

---

## 5. [Major] Khoảng trống hợp đồng replay và mất phản hồi ở `moneyTransactionCreate`, `moneyRecurrenceGenerate` và `Idempotency-Key`

- **Bất biến bị ảnh hưởng:** Ghi đúng một lần khi mất phản hồi hoặc gửi lại có xác thực (D03, D04, D05).
- **Ví dụ từ gói tài liệu:**
  - `MoneyTransactionCreateInput` trong `03-design.md` bổ sung `clientRequestId` ("chuỗi không trống tối đa 128 ký tự"), nhưng chưa quy định từ chối chuỗi toàn khoảng trắng (`"   "`), chưa liệt kê đầy đủ `recurrence`, `excludeFromAnalyticsAndBudget`, `tagIds`/`tagNames` vào danh sách chuẩn hóa băm SHA-256 (nếu bỏ sót `recurrence`, gửi lại cùng `clientRequestId` với `recurrence` khác sẽ bị coi là trùng hợp lệ), và chưa chốt với cặp chuyển tiền thì `money_create_request` lưu/trả ID của dòng nào (`out` khớp `accountId`) cùng dạng `JSONObject` đầy đủ khi replay.
  - Trong `moneyTypeDefs`, `moneyRecurrenceGenerate(id: ID!, expectedNextRunAt: String)` để `expectedNextRunAt` là **tùy chọn**. Nếu thiếu `expectedNextRunAt` hoặc mất phản hồi sau khi commit, gọi lại hàm sẽ tạo giao dịch trùng hoặc gặp xung đột mà không có mã lỗi/cách xử lý rõ ràng (mâu thuẫn với ca `D4`: "Mẫu thường gửi trùng slot chỉ ghi một lần").
  - Ở `/api/investment/import/commit`, `03-design.md` chỉ nêu "HTTP Idempotency-Key vẫn bảo vệ lần gửi, cùng lần thử lại phải dùng cùng mã HTTP", nhưng không bắt buộc `Idempotency-Key`, không chốt phạm vi khóa theo `(workspaceId, userSub, route)` kèm băm nội dung yêu cầu (`409` nếu dùng lại khóa cho nội dung khác), khiến dòng thiếu `externalId` dễ bị ghi trùng nếu mất phản hồi.
- **Sửa bắt buộc:**
  1. Từ chối `clientRequestId` rỗng hoặc toàn khoảng trắng sau `trim()` (`400`/`BAD_REQUEST`); liệt kê tường minh toàn bộ trường đầu vào (gồm `recurrence`, `excludeFromAnalyticsAndBudget`, `tagIds`, `tagNames`) trong đầu vào băm SHA-256; chốt rõ trả ID dòng `out` và cấu trúc `JSONObject` nhất quán cho cặp chuyển tiền khi replay.
  2. Chuyển `expectedNextRunAt` của `moneyRecurrenceGenerate` thành bắt buộc (`String!`) hoặc quy định cơ chế chống ghi trùng theo `(templateId, slot)` và mã lỗi `CONFLICT` khi slot đã chạy.
  3. Chốt hợp đồng `Idempotency-Key` cho `/api/investment/import/commit`: phạm vi `(workspaceId, userSub, route)`, kiểm tra băm nội dung (`409` nếu khác payload), hoàn trả nguyên mã HTTP và body khi thử lại hợp lệ, và quy định bắt buộc header hay xử lý khi thiếu header.
- **Kiểm thử hồi quy:** Mở rộng `D4`, `F1`, `G1`, `U6`: gửi `clientRequestId: "   "` bị từ chối; replay cùng `clientRequestId` nhưng khác `recurrence` trả `CONFLICT`; replay `commit` cùng `Idempotency-Key` khác body trả `409`; `moneyRecurrenceGenerate` cùng slot không thể ghi hai giao dịch.
