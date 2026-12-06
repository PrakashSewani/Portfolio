/** The title bar every project window shares: three lights and one or more tabs, the first active. */
export default function WinBar({ tabs, right }: { tabs: string[]; right?: string }) {
  return (
    <div className="app-bar">
      <i />
      <i />
      <i />
      {tabs.map((t, k) => (
        <span className={k === 0 ? 'app-tab on' : 'app-tab'} key={t}>
          {t}
        </span>
      ))}
      {right && <span className="app-bar-right">{right}</span>}
    </div>
  );
}
