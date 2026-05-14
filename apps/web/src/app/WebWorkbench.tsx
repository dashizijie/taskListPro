const shellSections = [
  {
    label: "Task filters",
    role: "complementary" as const,
    className: "workbench__sidebar workbench__sidebar--left",
    accent: "Quiet slices, versions, and ownership controls live here."
  },
  {
    label: "Task list",
    role: "region" as const,
    className: "workbench__main",
    accent: "The task stream anchors the center column."
  },
  {
    label: "Task details",
    role: "complementary" as const,
    className: "workbench__sidebar workbench__sidebar--right",
    accent: "Selection details and next-step context land on the right."
  }
] as const;

export function WebWorkbench() {
  return (
    <div className="app-shell">
      <header className="topbar" role="banner" aria-label="Web task workbench">
        <div className="topbar__eyebrow">Browser workbench</div>
        <h1 className="topbar__title">Web task workbench</h1>
      </header>

      <div className="workbench" aria-label="Task workspace">
        {shellSections.map((section) => {
          const Tag = section.role === "region" ? "section" : "aside";

          return (
            <Tag
              key={section.label}
              className={section.className}
              aria-label={section.label}
            >
              <p className="panel__kicker">{section.label}</p>
              <p className="panel__copy">{section.accent}</p>
            </Tag>
          );
        })}
      </div>
    </div>
  );
}
