// Deterministic, URL-safe profile slugs: organization name + EIN digits.

export function makeSlug(name, ein) {
  const base = String(name || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-')
  const einDigits = String(ein || '').replace(/\D/g, '')
  const stem = base || 'organization'
  return einDigits ? `${stem}-${einDigits}` : stem
}

export function isNonprofitSlug(value) {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(String(value || ''))
}
