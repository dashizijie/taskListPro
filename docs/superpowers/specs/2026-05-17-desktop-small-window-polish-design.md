# Desktop Small Window Polish Design

## Context

The Desktop app is now constrained to a 300-500px window, but the interface still behaves like a compressed web layout. The current top controls occupy too much vertical space, selected task actions can over-expand rows, and the detail drawer competes with the list instead of behaving like a focused small-window panel. The previous version menu obstruction has been reduced, but popover layering and close behavior should be made more robust.

## Goal

Make the Desktop app feel purpose-built for a compact task window. The main path should be: create a task quickly, scan tasks, select one, act on it, and open details without layout jumps or visual obstruction.

## Recommended Approach

Use a compact single-column workbench with progressive disclosure:

- Keep quick entry visible and prominent.
- Compress workspace status and filters into smaller controls that do not read as large cards.
- Make task rows adaptive to content, but dense by default.
- Move task details into an overlay panel rather than an inline content block.
- Ensure popovers, menus, and panels have explicit layering and close behavior.

This is preferable to only shrinking spacing because the current structure is the source of most perceived awkwardness. A more radical keyboard-first redesign is out of scope for this pass.

## UI Design

### Top Area

The top area should become a compact command strip. Workspace name and sync status remain visible but smaller. Quick entry stays directly reachable. Search, "only mine", and version filtering should be presented as a compact filter strip, with the version list acting as a true popover that can close on selection, outside click, and Escape.

### Task List

Task rows should wrap long titles naturally without using a fixed height. The default row should show title and a compact meta line only. Selected rows should expose actions without pushing the layout into a bulky card; actions can use compact icon-sized buttons with labels kept accessible.

### Detail Panel

Task details should open as a small overlay sheet above the task list. It should have a clear header, close button, constrained height, internal scrolling if needed, and a backdrop/edge treatment that makes the layer relationship clear. Closing should return the user to the list without changing the selected task.

### Empty State

The empty state should be compact and centered within the remaining list area. It should not be obscured by menus or detail panels, and it should not use oversized text for this window size.

## Interaction Requirements

- Pressing `N` still focuses quick entry.
- Clicking a task selects it.
- Opening details should not hide the top command area.
- Detail panel closes with its close button and Escape.
- Version filter popover closes on option click, outside click, and Escape.
- Touch/click targets should remain at least 40px high where space is constrained.
- Focus styles must remain visible.

## Components To Update

- `AppShell.tsx`: add explicit detail panel open/close behavior and Escape handling.
- `ToolbarFilters.tsx`: keep compact controls and preserve search/filter behavior.
- `VersionFilterPopover.tsx`: harden outside-click and Escape dismissal.
- `TaskList.tsx` / `TaskRow.tsx`: adjust selected-row action presentation and adaptive density.
- `TaskDetailDrawer.tsx`: convert the inline drawer into an overlay sheet.
- `workbench.css`: define compact layout, z-index layers, overlay sheet, and small-window spacing.

## Testing

Automated tests should cover:

- Version filter is closed by default, opens on click, closes after selecting an option.
- Version filter closes on Escape.
- Detail panel opens for a selected task and closes on Escape or close button.
- Long task titles remain visible in compact rows.

Manual verification should check the built Desktop UI at the target 400x720 window size for no overlapping controls, no horizontal scroll, and no permanently open menus.
