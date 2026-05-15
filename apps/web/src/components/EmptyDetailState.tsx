export function EmptyDetailState() {
  return (
    <aside
      className="workbench__sidebar workbench__sidebar--right detail-state"
      aria-label="任务详情"
    >
      <p className="panel__kicker">任务详情</p>
      <h2 className="detail-state__title">尚未选中任务</h2>
      <p className="detail-state__copy">
        选中一条任务后，可在这里查看它的最新摘要。
      </p>
    </aside>
  );
}
