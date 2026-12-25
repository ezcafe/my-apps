Result: clean

## Kết luận rà soát

Thiết kế trong [03-design.md](03-design.md) và kế hoạch chia lô trong [04-tasks.md](04-tasks.md) đã xử lý triệt để phát hiện Major trước đó về cổng hoàn thành `B3`. Không còn phát hiện Critical hoặc Major nào mở; các nội dung API/DB đã xác nhận trước đó không bị phá vỡ bởi việc tách mốc kiểm thử này.

## Xác nhận việc tách nhóm ca `B3`

Việc tách `B3` thành bốn mốc (`B3-core`, `B3-graphql-c`, `B3-read-d`, `B3-export-e`) khớp đúng phạm vi tệp phụ trách của từng lô tuần tự (`B -> C -> D -> E`) và giữ nguyên toàn bộ yêu cầu kiểm thử ở bước đóng sau G:

- **Lô B (`B3-core`)**: Chỉ kiểm tra trên `db/schema/{money,investment,safe-minor}.ts`, `lib/{money-minor,format-money,money-ledger,money-account-balance}.ts`, migration `0057` và báo cáo CLI `scripts/recompute-money-balances.mjs` (đã hoàn thành từ lô A). Không phụ thuộc GraphQL hay dịch vụ ở C–E.
- **Lô C (`B3-graphql-c`)**: Chạy qua GraphQL thật cho các bề mặt do C sở hữu hoặc khởi tạo (`accounts`, `budgets` 3 tỷ, `bootstrap`, `analytics`, `validators/money.ts`, `money-typeDefs`, `money-resolvers`), gồm cả tổng vượt biên và hai số sai bù trừ nhau.
- **Lô D (`B3-read-d`)**: Chạy cho đầu vào `BigInt` khi tạo/sửa giao dịch qua GraphQL thật cùng đường đọc danh sách, chi tiết giao dịch (`lib/money-services/transactions.ts`) và chuỗi số dư (`lib/analytics-balance-series.ts`) thuộc quyền D.
- **Lô E (`B3-export-e`)**: Chạy qua đường xuất thật `lib/money-export.ts` thuộc quyền E, bảo đảm lỗi `UNSAFE_STORED_MINOR` không trả tệp dở.
- **Đóng lô sau G**: Re-use dữ liệu biên từ `B3-core` và chạy lại đầy đủ cả bốn phần `B3-core`, `B3-graphql-c`, `B3-read-d`, `B3-export-e` cùng toàn bộ bộ `T`, `I`, `U`, `pnpm test`, `pnpm typecheck`, `pnpm lint` và `pnpm api:export-schema`.

## Kiểm tra các bề mặt liên kết (không phát sinh hồi quy)

- **Phạm vi và quyền**: Các chốt về RLS trên ba bảng mới, phân tách `money_maintenance` / `money_cron` (chỉ đọc) / `money_app` (ghi qua `runInWorkspace`), `REPEATABLE READ READ ONLY` cho CLI/xuất nhiều bảng, khóa tư vấn theo cặp số nguyên có dấu tăng dần và `SET LOCAL lock_timeout = '2s'` giữ nguyên không đổi.
- **Tương thích nâng cấp và độ chính xác**: `opening_balance_minor`, `transfer_direction` và `balance_applied` giữ `NULL` cho lịch sử cũ; `CHECK NOT VALID` kết hợp trigger có điều kiện trên `(kind, transfer_pair_id, transfer_direction)` và tổng `COALESCE(SUM(...),0)::text` kèm kiểm tra biên min/max không bị ảnh hưởng bởi việc tách thứ tự chạy `B3`.

## Bằng chứng giai đoạn triển khai còn chờ (không phải lỗi thiết kế)

- Chạy thực tế các bộ kiểm thử `T`, `I` (PostgreSQL 18 tách riêng nâng cấp từ fixture `0056`), `U` (Playwright trên hai workspace, hai theme sáng/tối, kiểm tra **skeleton parity**), `pnpm typecheck`, `pnpm lint` và `pnpm api:export-schema` trong quá trình thực thi các lô **A–G**.

---

# Vòng trước

## Kết luận rà soát

Thiết kế tổng thể đã phủ đúng **D01–D05**, tách P0 trước P1, giữ tương thích lùi và cô lập quyền/giao dịch xuyên tính năng (Money, Loans, Investments, Reset/Clone, Cron). Tuy nhiên còn **1 lỗi Major** ở thứ tự phụ thuộc và cổng kiểm chứng giữa lô **B** và các lô **C–E**, làm lô B không thể tự khép kín trước khi bàn giao tệp chung.

## Phát hiện Critical / Major

### [Major] Cổng hoàn thành `B3` của lô B phụ thuộc vào tệp thuộc lô C, D và E

- **Bất biến bị ảnh hưởng**: Thứ tự chạy tuần tự các lô (`A -> B -> C -> D -> E -> F -> G`) và quy tắc TDD bắt buộc mỗi lô phải xanh đầy đủ bằng chứng hoàn thành trước khi lô sau nhận lại tệp chung.
- **Ví dụ từ hồ sơ**:
  - Bảng lô quy định lô **B · P0** (`Phụ thuộc: A`) chỉ sở hữu `db/schema/{money,investment,safe-minor}.ts`, `lib/money-service-error.ts`, migration `0057`, `db/index.ts`, `lib/{money-ledger,money-account-balance,money-minor,format-money}.ts` và ghi **Bằng chứng hoàn thành: `B1–B3`**.
  - Ca **`B3`** lại yêu cầu chạy **T và I qua GraphQL thật** cho: tạo/sửa ngân sách 3 tỷ (`limitAmountMinor` dùng `BigInt`), biến object/literal/chuỗi chuẩn, và lỗi cả kết quả trên **bootstrap, danh sách, chi tiết, xuất và tổng bù trừ** khi chèn `±9007199254740993`.
  - Trong khi đó, `lib/graphql/{money-typeDefs,money-resolvers}.ts`, `lib/validators/money.ts`, `lib/money-services/{budgets,bootstrap,analytics}.ts` thuộc **lô C**; `lib/money-services/transactions.ts` (danh sách, chi tiết) và `lib/analytics-balance-series.ts` thuộc **lô D**; còn `lib/money-export.ts` thuộc **lô E**. Ở cuối lô B, các bề mặt này chưa đổi sang `BigInt` và kiểm tra biên mới nên `B3` không thể chạy xanh tại lô B (khác với `A2` đã ghi rõ `T và I sau B`).
- **Chỉnh sửa bắt buộc**:
  - Tách kiểm chứng `B3` theo đúng phạm vi sở hữu từng lô trong bảng **Thứ tự và tệp phụ trách** và bảng **Planned tests**:
    - **Tại lô B (`B3-core`)**: Chỉ yêu cầu kiểm thử unit và tích hợp DB cho `db/schema/safe-minor.ts`, `lib/money-minor.ts`, `lib/format-money.ts`, `lib/money-ledger.ts` và `lib/money-account-balance.ts` (đọc/ghi/báo lỗi vượt biên `MAX_SAFE_INTEGER` và `±9007199254740993` trực tiếp qua tầng schema/helper).
    - **Sau lô C (`B3-graphql-c`)**: Chạy phần GraphQL thật cho `BigInt` (biến object, literal, chuỗi chuẩn), ngân sách 3 tỷ, `bootstrap` và tổng hợp `analytics`.
    - **Sau lô D (`B3-read-d`)**: Chạy phần danh sách, chi tiết giao dịch và chuỗi số dư khi có số lỗi `UNSAFE_STORED_MINOR`.
    - **Sau lô E (`B3-export-e`)**: Chạy phần xuất dữ liệu (`lib/money-export.ts`) khi có số vượt biên.
- **Kiểm thử hồi quy cần bổ sung/cập nhật**:
  - Ghi rõ các mốc chạy `B3` (`B3-core` ở B, `B3-graphql-c` ở C, `B3-read-d` ở D, `B3-export-e` ở E) trong `lib/money-ledger.test.ts` và `lib/money-ledger-db.test.ts`, bảo đảm chạy lại toàn bộ `B3` tích hợp đầy đủ ở bước đóng sau G.

## Đối chiếu các vùng liên kết khác (đã đạt)

- **D01–D05 và ranh giới giữa các tính năng**: Loans dùng chung Unit of Work và khôi phục phạm vi RLS khoản vay trước khi ghi trạng thái; Investments phân biệt mở vị thế (không tác động tiền) với đóng/nạp/rút (`balance_applied = true`) và chặn đảo tiền dòng cũ (`NULL`); Reset toàn workspace xóa đúng thứ tự trước khi xóa `money_account`, `defaultCurrency` và xóa `http_idempotency` của route nhập sao kê, còn Reset riêng Money giữ khóa nguồn khi giữ Investments và chặn nếu còn liên kết không an toàn; Clone khóa hai workspace theo thứ tự cặp số ký hiệu tăng dần tránh deadlock.
- **No-op và rollback**: Sửa tên giữ nguyên số dư, chỉnh bằng số cũ không ghi điều chỉnh, giữ nguyên tiền tệ là no-op; `lock_timeout` / deadlock rollback sạch và trả `503 LOCK_TIMEOUT` (`retryable: true`); `import-all` dùng savepoint theo từng loại để không giữ nửa cặp/thẻ của loại lỗi; `http_idempotency` hoàn tất trong cùng commit Money và chỉ hủy claim `in_progress` khi rollback.
- **Phát hành và khôi phục**: Dừng ghi và cron, chạy báo cáo chỉ đọc `scripts/recompute-money-balances.mjs` trước và sau migration cộng thêm `0057`, không trộn bản cũ/mới, không tự bù dữ liệu cũ hoặc hạ cấp chồng lên dữ liệu mới.

## Bằng chứng giai đoạn triển khai còn chờ (không phải lỗi thiết kế)

- **Chạy kiểm thử và xác minh giao diện**: Các bộ `T`, `I` (trên PostgreSQL 18 tách riêng từ fixture `0056`), `U` (Playwright trên hai workspace, giao diện hẹp/rộng, tải chậm), `pnpm typecheck`, `pnpm lint`, `pnpm api:export-schema`, kiểm tra **skeleton parity** (không nhảy bố cục) và kiểm tra thực tế trên cả hai theme sáng/tối theo `docs/DESIGN_GUIDE.md` là bằng chứng cần tạo và nghiệm thu trong các lô **A–G** sau khi sửa xong kế hoạch lô.
