const DAY = 86400000;
export function backupHealth(lastBackup, monitorStart, now) {
  const last = typeof lastBackup === 'string' ? Date.parse(lastBackup) : NaN;
  const start = typeof monitorStart === 'string' ? Date.parse(monitorStart) : NaN;
  const known = Number.isFinite(last) && last <= now;
  const anchor = known ? last : start;
  const hasAnchor = Number.isFinite(now) && Number.isFinite(anchor) && anchor <= now;
  const age = hasAnchor ? (now - anchor) / DAY : 0;
  const severity = age > 7 ? 'critical' : age > 3 ? 'warning' : known ? 'success' : 'info';
  return {severity, known, date: known ? lastBackup : null, days: hasAnchor ? Math.floor(age) : null};
}
