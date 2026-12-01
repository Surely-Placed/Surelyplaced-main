export function formatPreferredCallLabel(preferredDatetime, timezoneLabel) {
  const when = new Date(preferredDatetime);
  if (Number.isNaN(when.getTime())) {
    return timezoneLabel || '';
  }
  const formatted = when.toLocaleString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'UTC',
    timeZoneName: 'short',
  });
  return timezoneLabel ? `${formatted} (${timezoneLabel})` : formatted;
}
