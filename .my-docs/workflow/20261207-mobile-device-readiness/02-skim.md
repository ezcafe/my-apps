# Skim

**Result:** done

- `components/app-shell.tsx` owns the desktop rail and mobile menu placement. `components/money-section-tabs.tsx` owns the shared drawer and Money header. Registry and section route matching are already centralized.
- `components/ui/tabs.tsx` is used by Money Categories and API Help. `components/money-transaction-stream.tsx` owns the ledger's filter mode, while the filter disclosure already exposes its applied count and expanded state.
- Existing Money tests cover phone widths of 320 and 390 pixels. Shared Money chrome and ledger filters have existing skeletons. The repository guide calls for semantic tokens, matching skeleton geometry, and content layout based on available space.
- The previous browser review reached the Money bootstrap error, so populated Money behavior is still unverified. No authenticated storage path or booted headset simulator was available in this run.
