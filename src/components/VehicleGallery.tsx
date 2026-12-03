import { useCallback, useEffect, useRef, useState } from 'react'
import type { TouchEvent } from 'react'
import { ChevronLeft, ChevronRight, Expand, X, ZoomIn, ZoomOut } from 'lucide-react'
import { optimizedImage } from '../lib/images'
import { T, useLocale } from '../i18n'

type GalleryImage = { src: string; caption?: string }

export default function VehicleGallery({ images, name }: { images: GalleryImage[]; name: string }) {
  const { t } = useLocale()
  const [active, setActive] = useState(0)
  const [lightbox, setLightbox] = useState(false)
  const [zoomed, setZoomed] = useState(false)
  const thumbs = useRef<Array<HTMLButtonElement | null>>([])
  const touch = useRef<{ x: number; y: number } | null>(null)

  const total = images.length
  const current = images[Math.min(active, Math.max(total - 1, 0))]

  const goTo = useCallback((index: number) => {
    if (!total) return
    setActive((index + total) % total)
  }, [total])

  const previous = useCallback(() => goTo(active - 1), [active, goTo])
  const next = useCallback(() => goTo(active + 1), [active, goTo])

  useEffect(() => {
    thumbs.current[active]?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })
  }, [active])

  useEffect(() => {
    if (!lightbox) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setLightbox(false)
      if (event.key === 'ArrowLeft') previous()
      if (event.key === 'ArrowRight') next()
    }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [lightbox, previous, next])

  useEffect(() => {
    setZoomed(false)
  }, [active, lightbox])

  if (!total) return null

  const startSwipe = (event: TouchEvent) => {
    const point = event.touches[0]
    touch.current = { x: point.clientX, y: point.clientY }
  }

  const endSwipe = (event: TouchEvent) => {
    if (!touch.current) return
    const point = event.changedTouches[0]
    const dx = point.clientX - touch.current.x
    const dy = point.clientY - touch.current.y
    touch.current = null
    if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy)) return
    if (dx > 0) previous()
    else next()
  }

  return (
    <T>
    <div className="vehicle-gallery">
      <div
        className="gallery-main"
        onTouchStart={startSwipe}
        onTouchEnd={endSwipe}
      >
        <button
          type="button"
          className="gallery-image-button"
          onClick={() => setLightbox(true)}
          aria-label={t('Agrandir la photo')}
        >
          <img
            src={optimizedImage(current.src, 1400)}
            alt={current.caption ? `${name} · ${current.caption}` : name}
            loading="eager"
          />
        </button>

        {total > 1 && (
          <>
            <button type="button" className="gallery-arrow gallery-arrow-prev" onClick={previous} aria-label={t('Photo précédente')}>
              <ChevronLeft size={22} />
            </button>
            <button type="button" className="gallery-arrow gallery-arrow-next" onClick={next} aria-label={t('Photo suivante')}>
              <ChevronRight size={22} />
            </button>
          </>
        )}

        <span className="gallery-counter">{active + 1} / {total}</span>
        <button type="button" className="gallery-expand" onClick={() => setLightbox(true)} aria-label={t('Agrandir la photo')}>
          <Expand size={18} />
        </button>
      </div>

      {total > 1 && (
        <div className="gallery-thumbs" role="list" aria-label={t('Photos du véhicule')}>
          {images.map((image, index) => (
            <button
              key={`${image.src}-${index}`}
              type="button"
              ref={element => { thumbs.current[index] = element }}
              className={`gallery-thumb${index === active ? ' is-active' : ''}`}
              onClick={() => goTo(index)}
              aria-label={`${t('Choisir la photo')} ${index + 1}`}
              aria-current={index === active}
              role="listitem"
            >
              <img src={optimizedImage(image.src, 240)} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      )}

      {lightbox && (
        <div
          className={`lightbox${zoomed ? ' is-zoomed' : ''}`}
          role="dialog"
          aria-modal="true"
          aria-label={t('Photos du véhicule')}
          onTouchStart={startSwipe}
          onTouchEnd={endSwipe}
        >
          <div className="lightbox-bar">
            <span>{active + 1} / {total}</span>
            <div className="lightbox-actions">
              <button type="button" onClick={() => setZoomed(value => !value)} aria-label={zoomed ? t('Zoom arrière') : t('Zoom avant')}>
                {zoomed ? <ZoomOut size={20} /> : <ZoomIn size={20} />}
              </button>
              <button type="button" onClick={() => setLightbox(false)} aria-label={t('Fermer')}>
                <X size={20} />
              </button>
            </div>
          </div>

          <div className="lightbox-stage" onClick={() => setZoomed(value => !value)}>
            <img
              src={optimizedImage(current.src, zoomed ? 2200 : 1600)}
              alt={current.caption ? `${name} · ${current.caption}` : name}
            />
          </div>

          {total > 1 && (
            <>
              <button type="button" className="lightbox-arrow lightbox-arrow-prev" onClick={previous} aria-label={t('Photo précédente')}>
                <ChevronLeft size={28} />
              </button>
              <button type="button" className="lightbox-arrow lightbox-arrow-next" onClick={next} aria-label={t('Photo suivante')}>
                <ChevronRight size={28} />
              </button>
            </>
          )}
        </div>
      )}
    </div>
    </T>
  )
}
