Result: clean

- Frequent choices and the current selection remain visible above the search field. The proposed inline results, labeled field, empty state, and short-list treatment match the Money design guide. Keep browse results open when focus moves from the field to a result chip so that a keyboard user can select it. [Material 3 chip guidance](https://developer.android.com/develop/ui/compose/components/chip)
- Preserve selection semantics, form behavior, usage ranking, and stable ordering through the shared component. Cover changes to existing loading skeletons and verify the chip groups in light and dark themes, including narrow layouts.
- Keep widget grouping independent from usage ranking. Income and Expense each keep their categories together by parent. Verify grouping with interleaved fixture data and filtered parents.
- The isolated API and DB reviews are clean. The shared timezone loader is the right place to normalize the verified alias while preserving the GraphQL payload and stored workspace setting.
