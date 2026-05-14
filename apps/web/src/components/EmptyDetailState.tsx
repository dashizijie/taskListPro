export function EmptyDetailState() {
  return (
    <aside
      className="workbench__sidebar workbench__sidebar--right detail-state"
      aria-label="Task details"
    >
      <p className="panel__kicker">Task details</p>
      <h2 className="detail-state__title">Nothing selected yet</h2>
      <p className="detail-state__copy">
        Select a task to inspect its latest browser-ready summary.
      </p>
    </aside>
  );
}
