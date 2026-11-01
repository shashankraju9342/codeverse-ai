export default function Loading() {
  return (
    <div className="stack" style={{ padding: 40 }} aria-label="Loading content">
      <div className="skeleton" style={{ height: 60, width: "60%" }} />
      <div className="grid grid-3">
        <div className="skeleton" />
        <div className="skeleton" />
        <div className="skeleton" />
      </div>
      <div className="skeleton" style={{ height: 300 }} />
    </div>
  );
}
