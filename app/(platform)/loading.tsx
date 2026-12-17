export default function PlatformLoading() {
  return (
    <div className="stack" style={{ padding: 40 }} role="status" aria-label="Loading page">
      <div className="skeleton" style={{ height: 44, width: "40%" }} />
      <div className="skeleton" style={{ height: 18, width: "65%" }} />
      <div className="grid grid-3">
        <div className="skeleton" style={{ height: 180 }} />
        <div className="skeleton" style={{ height: 180 }} />
        <div className="skeleton" style={{ height: 180 }} />
      </div>
      <div className="skeleton" style={{ height: 260 }} />
    </div>
  );
}
