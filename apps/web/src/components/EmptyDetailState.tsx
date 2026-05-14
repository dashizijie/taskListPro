export function EmptyDetailState() {
  return (
    <aside
      className="workbench__sidebar workbench__sidebar--right detail-state"
      aria-label="Task details"
    >
      <p className="panel__kicker">Task details</p>
      <h2 className="detail-state__title">Nothing selected yet</h2>
      <p className="detail-state__copy">
        Task 4 will turn this column into the detail panel. For now it stays a
        quiet browser-side landing area.
      </p>
    </aside>
  );
}

