export function ignoreRepeatTaps(event: React.MouseEvent) {
  if (event.detail > 1) {
    event.stopPropagation();
    event.preventDefault();
  }
}

export function Confetti() {
  return (
    <div className="confetti" aria-hidden="true">
      {Array.from({ length: 28 }, (_, i) => (
        <span
          key={i}
          style={{
            left: `${(i * 37) % 100}%`,
            animationDelay: `${(i % 7) * 90}ms`,
            background: ['#ffcf4a', '#5edb8b', '#ff6b7a', '#6ec6ff', '#9b7bff'][i % 5],
          }}
        />
      ))}
    </div>
  );
}
