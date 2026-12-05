# Money widget design

**Result:** done

## Recommended option — link to the transaction item

Use a small URL contract on `/money`. For example, `/money?view=transactions&edit=<id>` opens Transactions, expands the matching item, and shows **Quick add transaction** inside it. Use that destination for Full edit and old edit links. Reports, Settings, and new Quick add entries each have their own view. Read supported parameters at the page boundary and resolve them on navigation and browser Back. Preserve typed command navigation. Missing or unrecognized views open the current default. Give explicit edit and specialized create contexts precedence over classifying free text.

**Pros.** Links, refresh, bookmarks, and browser Back can restore the same expanded item. The current editor already supports existing records. **Cons.** Query state must stay in sync with widget navigation and the current workspace.

## Alternative — keep the editor target in component state

For example, Full edit could set `editingId` on the Transactions widget and render the editor in the matching item. **Pros.** Clicking Full edit needs fewer navigation changes. **Cons.** Refresh loses the edit target. Retired URLs still need a way to set the initial state. Use the URL option so every entry point can restore the same item.

## Form and navigation

- Keep one persistent natural-language input with a stable DOM identity. Associate that input and Confirm & Route with one native form in ordinary quick add. Handle submission once and guard synchronous repeated attempts through completion. Keep keyboard navigation, Escape and editing text with an IME intact. Show missing required selections, keep values on failure, and refresh affected queries after success.
- Keep Type, Amount, Account, Category, and Date in the main Quick add controls. **All fields** reveals the other supported fields, such as Merchant, Tags, Notes, and the analytics and budget exclusion. **Hide fields** collapses that section while keeping draft values. Reuse the current toggle and expose its expanded state.
- Use the existing selectable chip control for each item in the two pickers. Group Category chips by Expense or Income and Account chips by existing account type. Keep category hierarchy labels, account balance labels, option eligibility, IDs, and keyboard selection. Keep non-VND keypad rules. In VND, append three or six zero digits through the existing amount update path.
- Use the Quick add section layout inside the expanded transaction item. Reuse the existing editor’s loaded fields, validation, update and delete operations, and query refresh. Key the edit form by workspace and record so each record has its own draft. Preserve supported transfer fields and safe return destinations. Local save and cancel end the edit in Transactions. A legacy link keeps its supported `returnTo` behavior. [React state and keys](https://react.dev/learn/preserving-and-resetting-state)
- Resolve a direct edit ID through the existing workspace-scoped record lookup if the transaction is outside the loaded list. Show the editor in the matching item once found. For missing or inaccessible records, show feedback in Transactions and keep writes unavailable.
- Select the existing specialized forms for their supported transaction kinds.
- Migrate current links and helpers to canonical destinations. Redirect only the four exact retired screens. Preserve applicable query values such as kind, instrumentId, returnTo, report filters and the existing ID. Audit old aliases and nested Settings links.
- Use the Reports section gap, semantic header tokens, and Money 2036 button styling. Reuse one Filters & actions trigger presentation with each widget’s relevant actions. Use existing CSS motion with reduced-motion support. Match the section order, gaps, and radii in affected loading views. The loading editor sits inside the expanded item and follows the same field layout.

- In the Transactions widget, vertically center both labels of the bulk selection button (Select and Done). Expand a transaction to reach Quick category. Keep the native select and vertically center its displayed category, including Uncategorized. Match the Money 2036 controls in both themes using semantic colors, the shared small radius and balanced vertical padding. Allow room for the text and arrow within the field height. Preserve its accessible name and keyboard behavior. [MDN native select styling](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/select#styling_with_css)

[Next.js redirect](https://nextjs.org/docs/app/api-reference/functions/redirect) · [React form](https://react.dev/reference/react-dom/components/form)
