export function slugify(str) {
  return (str || '')
    .replace(/đ/g, 'd').replace(/Đ/g, 'D') // đ / Đ don't decompose under NFD
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // strip combining diacritical marks
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}
