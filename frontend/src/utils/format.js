export function formatDate(date, locale = 'vi-VN') {
  return new Date(date).toLocaleDateString(locale);
}

export function formatDateTime(date, locale = 'vi-VN') {
  return new Date(date).toLocaleString(locale);
}

export function formatScore(score) {
  return typeof score === 'number' ? score.toFixed(1) : '-';
}

export function capitalizeFirst(str) {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
}

export function truncate(str, maxLength = 50) {
  if (!str || str.length <= maxLength) return str;
  return str.slice(0, maxLength) + '...';
}
