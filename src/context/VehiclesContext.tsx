import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { vehicles as fallbackVehicles } from '../data/vehicles'
import { apiFetch } from '../lib/api'
import { routeChangeEvent } from '../hooks/useRoute'
import type { VehicleDTO } from '../types/features'

type VehicleSource = 'api' | 'fallback'

type VehiclesContextValue = {
  vehicles: VehicleDTO[]
  vehicleById: (id: string) => VehicleDTO | undefined
  loading: boolean
  source: VehicleSource
  refresh: () => void
}

const initialVehicles: VehicleDTO[] = fallbackVehicles.map((vehicle, index) => ({
  ...vehicle,
  brandKey: 'AUTO GL',
  fuel: 'ELECTRIC',
  transmission: 'AUTOMATIC',
  category: 'CITY',
  isActive: true,
  isFeatured: index < 3,
  isSold: false,
  views: 0,
}))

const VehiclesContext = createContext<VehiclesContextValue | null>(null)

function normalizeVehicle(raw: unknown): VehicleDTO | null {
  if (!raw || typeof raw !== 'object') return null
  const item = raw as Partial<VehicleDTO>
  if (typeof item.id !== 'string' || typeof item.name !== 'string' || typeof item.price !== 'number') return null
  return {
    ...(item as VehicleDTO),
    gallery: Array.isArray(item.gallery) ? item.gallery : [],
    badges: Array.isArray(item.badges) ? item.badges : [],
    equipment: Array.isArray(item.equipment) ? item.equipment : [],
    technicalData:
      item.technicalData && typeof item.technicalData === 'object' && !Array.isArray(item.technicalData)
        ? item.technicalData
        : null,
    isActive: item.isActive !== false,
    isFeatured: Boolean(item.isFeatured),
    isSold: Boolean(item.isSold),
    views: typeof item.views === 'number' ? item.views : 0,
  }
}

/** Source publique unique : API d'abord, sélection locale en secours. */
export function VehiclesProvider({ children }: { children: ReactNode }) {
  const [vehicles, setVehicles] = useState<VehicleDTO[]>([])
  const [loading, setLoading] = useState(true)
  const [source, setSource] = useState<VehicleSource>('fallback')
  const mounted = useRef(true)

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      // L'API plafonne chaque page à 100 véhicules. La première page donne le
      // nombre total de pages ; les suivantes sont chargées en parallèle pour
      // afficher tout le stock sans multiplier les allers-retours.
      type Page = { items?: unknown; pages?: unknown }
      const first = await apiFetch<Page>('/cars?limit=100&sort=featured&page=1')
      if (!mounted.current || !first || !Array.isArray(first.items)) return

      const pages = typeof first.pages === 'number' && first.pages > 0
        ? Math.min(first.pages, 100)
        : 1
      const remaining = pages > 1
        ? (await Promise.allSettled(
            Array.from({ length: pages - 1 }, (_, index) =>
              apiFetch<Page>(`/cars?limit=100&sort=featured&page=${index + 2}`),
            ),
          )).flatMap(result => (result.status === 'fulfilled' ? [result.value] : []))
        : []
      if (!mounted.current) return

      const collected: VehicleDTO[] = []
      const seen = new Set<string>()
      for (const response of [first, ...remaining]) {
        if (!response || !Array.isArray(response.items)) continue
        for (const raw of response.items) {
          const item = normalizeVehicle(raw)
          if (item && !seen.has(item.id)) {
            seen.add(item.id)
            collected.push(item)
          }
        }
      }

      setVehicles(collected)
      setSource('api')
    } catch {
      if (mounted.current) {
        // L'API est injoignable : on conserve les données déjà affichées, sinon
        // la sélection locale de secours évite une page vide.
        setVehicles(current => (current.length ? current : initialVehicles))
        setSource(current => (current === 'api' ? current : 'fallback'))
      }
    } finally {
      if (mounted.current && !silent) setLoading(false)
    }
  }, [])

  useEffect(() => {
    mounted.current = true
    void load()
    return () => {
      mounted.current = false
    }
  }, [load])

  // Le site est une SPA avec des URL propres : sans cela, un retour depuis
  // l'admin garderait l'ancienne liste en mémoire et masquerait les véhicules ajoutés.
  useEffect(() => {
    const refresh = () => {
      void load(true)
    }
    window.addEventListener('popstate', refresh)
    window.addEventListener(routeChangeEvent, refresh)
    return () => {
      window.removeEventListener('popstate', refresh)
      window.removeEventListener(routeChangeEvent, refresh)
    }
  }, [load])

  const value = useMemo<VehiclesContextValue>(() => ({
    vehicles,
    vehicleById: (id) => vehicles.find((vehicle) => vehicle.id === id),
    loading,
    source,
    refresh: () => {
      void load(true)
    },
  }), [vehicles, loading, source, load])

  return <VehiclesContext.Provider value={value}>{children}</VehiclesContext.Provider>
}

export function useVehicles() {
  const context = useContext(VehiclesContext)
  if (!context) throw new Error('useVehicles doit être utilisé dans <VehiclesProvider>')
  return context
}
