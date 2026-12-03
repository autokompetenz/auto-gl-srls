const CLOUDINARY = /^https:\/\/res\.cloudinary\.com\/([^/]+)\/image\/upload\/(.*)$/

/** Variantes légères pour les cartes et les miniatures, sans toucher aux images locales. */
export function optimizedImage(src: string | undefined | null, width: number): string {
  const value = String(src ?? '').trim()
  if (!value) return ''
  const match = value.match(CLOUDINARY)
  if (!match) return value
  const [, cloud, rest] = match
  const transformed = rest.replace(/^v\d+\//, '')
  return `https://res.cloudinary.com/${cloud}/image/upload/f_auto,q_auto,w_${width}/${transformed}`
}
