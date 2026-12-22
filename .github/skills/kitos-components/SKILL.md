---
name: kitos-components
description: Match existing KITOS component styling when creating or revising frontend dialogs, tables, row actions, and other controls.
---

# KITOS component styling

Start with the closest existing KITOS view that serves the same purpose. Inspect its template, shared components, and rendered layout. Reuse its typography, spacing, alignment, and interaction patterns through the shared wrappers in `src/app/shared/components`. Use the project theme, typography, and mixins for any necessary layout styles.

## Tables in dialogs

- Use `app-native-table` for read-only lists of affected records and similar dialog tables. Use its standard cell padding and dividers. Keep grouped rows in one shared table when their columns are compatible. Use semantic groups with `tbody` and `th scope="rowgroup"`. Prefer shared styling for group headers over feature-specific banners, colors, or borders. Keep shared changes scoped to the markup that needs them.
- Use small, bold `app-paragraph` titles for table sections and regular `app-paragraph` text for record names. Use `app-card`, `app-scrollbar-dialog`, and `app-dialog-actions` where the comparable dialog uses them. Keep confirmation and acknowledgement in the dialog footer when the table body scrolls.
- Reuse existing row actions, including their icon and alignment. For moving an IT system usage, put `app-icon-button` with `app-arrow-right-icon` beside the organization name using `app-content-space-between`. Provide a localized tooltip and an accessible name that identifies the affected organization when several rows have the same action.

Compare against the [registered usages dialog](../../../src/app/shared/components/grid/it-system-usage-column/grid-usages-dialog/grid-usages-dialog.component.html) for the move icon and its placement, the [usage-migration preview](../../../src/app/shared/components/grid/it-system-usage-column/grid-usages-consequences-dialog/grid-usages-consequences-dialog.component.html) for the card and footer layout, and the [shared native table styles](../../../src/app/shared/components/native-table/native-table.component.scss) for borders and spacing.

## Verify the rendered result

Compare the dialog visually with its reference using representative rows. Check heading size, dividers, action alignment, wrapping of long names, and footer visibility when the content scrolls. Run the Angular template check and the relevant existing Playwright journey. Follow the [testing skill](../testing/SKILL.md) and never duplicate a shared control test for each screen that uses it. If an icon wrapper uses `display: contents`, assert visibility on the rendered SVG and interact with the button by its accessible name.
