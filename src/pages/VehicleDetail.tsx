import { useRef } from 'react'
import { ArrowLeft, CalendarDays, Check, Fuel, Gauge, Heart, MapPin, Settings2, ShieldCheck } from 'lucide-react'
import ContactForm from '../components/ContactForm'
import VehicleCard from '../components/VehicleCard'
import VehicleDescription from '../components/VehicleDescription'
import VehicleGallery from '../components/VehicleGallery'
import { useVehicles } from '../context/VehiclesContext'
import type { Compare } from '../hooks/useCompare'
import type { Favorites } from '../hooks/useFavorites'
import { estimateMonthly } from '../lib/finance'
import { formatEuro, formatKm } from '../lib/format'
import { fuelLabel, readableDescription, relatedVehicles, vehicleFactGroups } from '../lib/vehicleFacts'
import { T, useLocale } from '../i18n'

export default function VehicleDetail({ id, favorites, compare }: { id: string; favorites: Favorites; compare: Compare }) {
  const { vehicles, vehicleById, loading } = useVehicles()
  const { t } = useLocale()
  const contactRef = useRef<HTMLDivElement | null>(null)
  const vehicle = vehicleById(id)

  if (!vehicle && loading) {
    return (
      <T>
      <div className="page shell empty-state">
        <p className="eyebrow">Chargement</p>
        <h1>Chargement du véhicule…</h1>
      </div>
      </T>
    )
  }

  if (!vehicle) {
    return (
      <T>
      <div className="page shell empty-state not-found">
        <p className="eyebrow">Annonce introuvable</p>
        <h1>Ce véhicule n’est plus disponible.</h1>
        <p>Il a peut-être été retiré de la sélection. Retrouvez les véhicules actuellement proposés.</p>
        <a className="btn btn-primary" href="/catalogue">Retour au catalogue</a>
      </div>
      </T>
    )
  }

  // Une annonce peut n'avoir qu'une image : la fiche reste affichable et
  // toutes les photos de la galerie sont navigables.
  const gallery = vehicle.gallery?.length
    ? vehicle.gallery
    : vehicle.image
      ? [{ src: vehicle.image, caption: vehicle.name }]
      : []

  const rawDescription = String(vehicle.description ?? '').trim()
  const description = readableDescription(vehicle.description)
  const factGroups = vehicleFactGroups(vehicle)
  const related = relatedVehicles(vehicle, vehicles, 3)
  const isFavorite = favorites.has(vehicle.id)
  const monthly = estimateMonthly(vehicle.price)
  const power = factGroups
    .find(group => group.title === 'Motorisation')
    ?.facts.find(fact => fact.label === 'Puissance')?.value
  const fuel = fuelLabel(vehicle.fuel, vehicle.version.split(' · ')[0])

  const scrollToContact = () => contactRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  return (
    <T>
    <div className="page shell detail-page">
      <a className="back-link" href="/catalogue"><ArrowLeft size={17} aria-hidden="true" /> Retour au catalogue</a>

      <div className="detail-head">
        <div>
          <p className="eyebrow">{vehicle.year} · {vehicle.version}</p>
          <h1>{vehicle.name}</h1>
          <p className="detail-subtitle"><MapPin size={16} aria-hidden="true" /> {vehicle.location} · {formatKm(vehicle.mileage)}</p>
        </div>
        <div className="detail-actions">
          <button
            type="button"
            className={compare.has(vehicle.id) ? 'compare-button large active' : 'compare-button large'}
            onClick={() => compare.toggle(vehicle.id)}
            aria-pressed={compare.has(vehicle.id)}
            aria-label={compare.has(vehicle.id) ? 'Retirer du comparateur' : 'Ajouter au comparateur'}
            title={t('Comparer')}
          >
            <span aria-hidden="true">⇄</span>
          </button>
          <button
            type="button"
            className={isFavorite ? 'heart-button large active' : 'heart-button large'}
            onClick={() => favorites.toggle(vehicle.id)}
            aria-pressed={isFavorite}
            aria-label={isFavorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
          >
            <Heart size={20} fill={isFavorite ? 'currentColor' : 'none'} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="detail-layout">
        <div className="detail-main">
          <div className="detail-gallery-block">
            {gallery.length
              ? <VehicleGallery images={gallery} name={vehicle.name} />
              : <p className="gallery-empty">Aucune image disponible pour ce véhicule.</p>}
          </div>

          <div className="detail-highlights">
            <span><CalendarDays size={16} aria-hidden="true" /> {vehicle.year}</span>
            <span><Gauge size={16} aria-hidden="true" /> {formatKm(vehicle.mileage)}</span>
            <span><Fuel size={16} aria-hidden="true" /> {fuel}</span>
            <span><Settings2 size={16} aria-hidden="true" /> {vehicle.gearbox}</span>
            {power && <span><ShieldCheck size={16} aria-hidden="true" /> {power}</span>}
          </div>

          {factGroups.length > 0 && (
            <section className="detail-section detail-specs">
              <p className="eyebrow">Fiche technique</p>
              <h2>Caractéristiques</h2>
              <div className="fact-groups">
                {factGroups.map(group => (
                  <div className="fact-group" key={group.title}>
                    <h3>{group.title}</h3>
                    <dl>
                      {group.facts.map(fact => (
                        <div key={fact.label}>
                          <dt>{fact.label}</dt>
                          <dd>{fact.value}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="detail-section detail-description-block">
            <p className="eyebrow">Le véhicule</p>
            <h2>Description du vendeur</h2>
            {description
              ? <VehicleDescription value={description} />
              : !rawDescription
                ? <VehicleDescription value="" />
                : null}
            {rawDescription && description !== rawDescription && (
              <details className="raw-sheet">
                <summary>Voir la fiche complète</summary>
                <VehicleDescription value={rawDescription} />
              </details>
            )}
          </section>

          {vehicle.equipment.length > 0 && (
            <section className="detail-section detail-equipment">
              <p className="eyebrow">Équipements</p>
              <h2>Équipements</h2>
              <ul className="equipment-list">
                {vehicle.equipment.map(item => <li key={item}><Check size={16} aria-hidden="true" /> {item}</li>)}
              </ul>
            </section>
          )}

          <section className="detail-section detail-contact" ref={contactRef}>
            <div className="contact-card">
              <div className="contact-card-head">
                <ShieldCheck size={20} aria-hidden="true" />
                <div>
                  <h2>Organiser un essai</h2>
                  <p>Envoyez-nous vos disponibilités : nous vous répondrons au plus vite.</p>
                </div>
              </div>
              <ContactForm vehicleLabel={vehicle.name} />
            </div>
          </section>
        </div>

        <aside className="detail-aside">
          <div className="price-card">
            <p className="price-label">Prix affiché</p>
            <p className="price-value">{formatEuro(vehicle.price)}</p>
            <p className="price-monthly">ou <strong>{formatEuro(monthly)}</strong> par mois*</p>
            {vehicle.badges.length > 0 && (
              <div className="price-badges">
                {vehicle.badges.slice(0, 2).map(badge => <span key={badge}>{badge}</span>)}
              </div>
            )}
            <div className="price-actions">
              <a className="btn btn-primary checkout-cta" href={`/commander/${encodeURIComponent(vehicle.id)}`}>
                Commander ce véhicule
              </a>
              <button type="button" className="btn btn-ghost trial-cta" onClick={scrollToContact}>
                Réserver un essai
              </button>
            </div>
            <ul className="price-trust">
              <li><Check size={16} aria-hidden="true" /> {vehicle.warranty ? `Garantie ${vehicle.warranty}` : 'Garantie incluse'}</li>
              <li><Check size={16} aria-hidden="true" /> Contrôle technique vérifié</li>
              <li><Check size={16} aria-hidden="true" /> Livraison possible</li>
            </ul>
            <a className="text-link" href="/simulation">Simuler mon budget</a>
            <p className="price-note">* Mensualité indicative calculée avec les hypothèses du simulateur.</p>
          </div>
        </aside>
      </div>

      <section className="related-section">
        <div className="section-head">
          <div>
            <p className="eyebrow">À considérer aussi</p>
            <h2>Dans la même gamme</h2>
          </div>
        </div>
        <div className="vehicle-grid related-grid">
          {related.map(item => (
            <VehicleCard
              key={item.id}
              vehicle={item}
              favorite={favorites.has(item.id)}
              onToggleFavorite={favorites.toggle}
              compared={compare.has(item.id)}
              onToggleCompare={compare.toggle}
            />
          ))}
        </div>
      </section>
    </div>
    </T>
  )
}
