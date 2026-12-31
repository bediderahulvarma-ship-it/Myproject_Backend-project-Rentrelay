export function SkeletonCard() {
  return (
    <div className="card" style={{ overflow: 'hidden' }} aria-hidden="true">
      <div className="skeleton" style={{ height: 188, borderRadius: 0 }} />
      <div className="card-body" style={{ display: 'grid', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
          <div className="skeleton" style={{ width: 72, height: 16 }} />
          <div className="skeleton" style={{ width: 64, height: 22 }} />
        </div>
        <div className="skeleton" style={{ width: '78%', height: 20 }} />
        <div className="skeleton" style={{ width: '50%', height: 14 }} />
        <div className="skeleton" style={{ width: '100%', height: 34 }} />
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            paddingTop: 12,
            borderTop: '1px solid var(--border-subtle)',
          }}
        >
          <div className="skeleton" style={{ width: 92, height: 22 }} />
          <div className="skeleton" style={{ width: 96, height: 32 }} />
        </div>
      </div>
    </div>
  );
}

export default function LoadingState({ message = 'Loading...', variant = 'cards', count = 6 }) {
  if (variant === 'table') {
    return (
      <div className="card card-body" style={{ display: 'grid', gap: 12 }} role="status" aria-label={message}>
        <div className="skeleton" style={{ width: '35%', height: 18 }} />
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="skeleton" style={{ width: '100%', height: 42 }} />
        ))}
      </div>
    );
  }

  return (
    <div role="status" aria-label={message}>
      <div className="grid-cards">
        {Array.from({ length: count }).map((_, idx) => (
          <SkeletonCard key={idx} />
        ))}
      </div>
    </div>
  );
}
