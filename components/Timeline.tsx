/**
 * A list of cards with a rail beside it (wide screens). The rail's marker
 * travels with the scroll and lights the track above it; see .rail in globals.css.
 */
export function Timeline({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative">
      <div className="rail" aria-hidden="true">
        <div className="rail-lit">
          <span className="rail-line" />
        </div>
        <span className="rail-dot" />
      </div>
      <ol className="space-y-4 sm:space-y-5">{children}</ol>
    </div>
  );
}

/** The station on the rail that belongs to one card. Its list item must be positioned. */
export function TimelineNode() {
  return <span className="rail-node" aria-hidden="true" />;
}
