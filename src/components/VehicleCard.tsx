import { Heart } from 'lucide-react'
import type { VehicleDTO } from '../types/features'
import { estimateMonthly } from '../lib/finance'
import { formatEuro, formatKm } from '../lib/format'
import { optimizedImage } from '../lib/images'
import { fuelLabel } from '../lib/vehicleFacts'
import { T } from '../i18n'

export default function VehicleCard({
  vehicle,
  favorite,
  onToggleFavorite,
  compared = false,
  onToggleCompare,
}: {
  vehicle: VehicleDTO
  favorite: boolean
  onToggleFavorite: (id: string) => void
  compared?: boolean
  onToggleCompare?: (id: string) => void
}) {
  const gearbox = vehicle.gearbox || vehicle.version.split(' · ')[1] || ''
  const fuel = fuelLabel(vehicle.fuel, vehicle.version.split(' · ')[0] || '')

  return (
    <T>
    <article className="vehicle-card">
      <a className="vehicle-media" href={`/vehicule/${vehicle.id}`} aria-label={`Voir ${vehicle.name}`}>
        <img src={optimizedImage(vehicle.image, 640)} alt={`${vehicle.name} ${vehicle.color}`} loading="lazy" />
        <span className="vehicle-year">{vehicle.year}</span>
      </a>
      <div className="vehicle-body">
        <div className="vehicle-heading">
          <div>
            <h3>{vehicle.name}</h3>
            <p>{vehicle.version}</p>
          </div>
          <div className="vehicle-controls">
            {onToggleCompare && (
              <button
                type="button"
                className={compared ? 'compare-button active' : 'compare-button'}
                onClick={() => onToggleCompare(vehicle.id)}
                aria-pressed={compared}
                aria-label={compared ? `Retirer ${vehicle.name} du comparateur` : `Ajouter ${vehicle.name} au comparateur`}
                title="Comparer"
              >
                <span aria-hidden="true">⇄</span>
              </button>
            )}
            <button
              type="button"
              className={favorite ? 'heart-button active' : 'heart-button'}
              onClick={() => onToggleFavorite(vehicle.id)}
              aria-pressed={favorite}
              aria-label={favorite ? `Retirer ${vehicle.name} des favoris` : `Ajouter ${vehicle.name} aux favoris`}
            >
              <Heart size={18} fill={favorite ? 'currentColor' : 'none'} aria-hidden="true" />
            </button>
          </div>
        </div>
        <div className="vehicle-meta">
          <span>{formatKm(vehicle.mileage)}</span>
          {fuel && <span>{fuel}</span>}
          {gearbox && <span>{gearbox}</span>}
        </div>
        {vehicle.badges.length > 0 && (
          <div className="vehicle-badges">
            {vehicle.badges.slice(0, 2).map(badge => <span key={badge}>{badge}</span>)}
          </div>
        )}
        <div className="vehicle-footer">
          <span className="vehicle-price">
            <strong>{formatEuro(vehicle.price)}</strong>
            <small>ou <b>{formatEuro(estimateMonthly(vehicle.price))}</b> par mois*</small>
          </span>
          <a className="card-link" href={`/vehicule/${vehicle.id}`}>
            Voir le véhicule
          </a>
        </div>
      </div>
    </article>
    </T>
  )
}
