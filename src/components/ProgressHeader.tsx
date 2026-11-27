interface Props {
  accepted: number;
  max: number;
  min: number;
}

/** "N of 10" bar with a marker at the minimum required count. */
export function ProgressHeader({ accepted, max, min }: Props) {
  const pct = Math.min(100, (accepted / max) * 100);
  const minPct = (min / max) * 100;
  return (
    <div className="progress">
      <div className="progress__row">
        <h2 className="progress__title">Uploaded Images</h2>
        <span className="progress__count">
          <strong>{accepted}</strong> of {max}
        </span>
      </div>
      <div className="progress__bar" role="progressbar" aria-valuemin={0} aria-valuemax={max} aria-valuenow={accepted} aria-label={`${accepted} of ${max} photos accepted`}>
        <div className="progress__fill" style={{ width: `${pct}%` }} />
        <span className="progress__marker" style={{ left: `${minPct}%` }} title={`Minimum ${min} photos`}>
          <span className="progress__marker-label">{min}</span>
        </span>
      </div>
      <p className="progress__hint">
        {accepted >= min ? `You have enough good photos. More variety helps (up to ${max}).` : `Upload at least ${min} good photos to continue (${min - accepted} more).`}
      </p>
    </div>
  );
}
