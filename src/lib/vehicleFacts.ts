import type { VehicleDTO } from '../types/features'

export type Fact = { label: string; value: string }
export type FactGroup = { title: string; facts: Fact[] }

export const FUEL_LABELS: Record<string, string> = {
  ELECTRIC: 'Électrique',
  HYBRID: 'Hybride',
  PETROL: 'Essence',
  DIESEL: 'Diesel',
  LPG: 'GPL',
}

export const fuelLabel = (fuel: string, fallback = ''): string => FUEL_LABELS[fuel] ?? fallback

const normalizeKey = (value: string): string =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

/** Les fiches AUTOMATIK sont en français ou en italien : les deux alias sont reconnus. */
const ALIASES: Record<string, string> = {
  'marque': 'brand', 'marca': 'brand',
  'modele': 'model', 'modello': 'model',
  'annee': 'year', 'anno': 'year',
  'date de production': 'production', 'data di produzione': 'production',
  'premiere immatriculation': 'registered', 'prima immatricolazione': 'registered',
  'date de mise en circulation': 'registered', 'mise en circulation': 'registered',
  'data di immatricolazione': 'registered', 'immatricolazione': 'registered',
  'type de carrosserie': 'body', 'tipo': 'body', 'carrozzeria': 'body', 'carrosserie': 'body',
  'portes': 'doors', 'numero di porte': 'doors', 'nombre de portes': 'doors',
  'places': 'seats', 'posti': 'seats', 'nombre de places': 'seats', 'numero di posti': 'seats',
  'couleur exterieure': 'exteriorColor', 'colore esterno': 'exteriorColor', 'couleur': 'exteriorColor', 'colore': 'exteriorColor',
  'couleur interieure': 'interiorColor', 'colore interno': 'interiorColor',
  'carburant': 'fuel', 'alimentazione': 'fuel', 'energie': 'fuel', 'motorisation': 'fuel',
  'cylindree': 'displacement', 'cilindrata': 'displacement',
  'puissance': 'power', 'potenza': 'power', 'puissance fiscale': 'fiscalPower', 'potenza fiscale': 'fiscalPower',
  'transmission': 'gearbox', 'boite': 'gearbox', 'cambio': 'gearbox', 'trasmissione': 'gearbox',
  'boite a vitesse': 'gearbox', 'boite de vitesse': 'gearbox', 'type de boite': 'gearbox',
  "norme d emission": 'emissionStandard', 'norma di emissione': 'emissionStandard',
  'emissions de co2': 'co2', 'emissioni di co2': 'co2', 'emissioni co2': 'co2',
  'kilometraggio': 'mileage', 'kilometrage': 'mileage', 'chilometraggio': 'mileage',
  'dernier entretien': 'service', 'ultimo tagliando': 'service',
  'validite du controle technique': 'inspection', 'validita del controllo tecnico': 'inspection',
  'revisione': 'inspection', 'controle technique': 'inspection',
  'nombre de cles': 'keys', 'numero di chiavi': 'keys',
  'finition': 'trim', 'volante': 'steering', 'peso a vuoto': 'weight',
  'traino non frenato': 'towing', 'traino frenato': 'towing', 'quantita': 'quantity',
  'lunghezza': 'length', 'larghezza': 'width', 'altezza': 'height',
  'equipement': 'equipment', 'equipements': 'equipment', 'equipaggiamento': 'equipment',
  'dotazioni': 'equipment', 'options': 'options', 'note': 'note', 'commentaire': 'note',
}

const LABELS: Record<string, string> = {
  registered: 'Première immatriculation',
  production: 'Date de production',
  body: 'Type de carrosserie',
  doors: 'Nombre de portes',
  seats: 'Nombre de places',
  exteriorColor: 'Couleur extérieure',
  interiorColor: 'Couleur intérieure',
  fuel: 'Carburant',
  displacement: 'Cylindrée',
  power: 'Puissance',
  gearbox: 'Boîte de vitesses',
  emissionStandard: 'Norme d’émission',
  co2: 'Émissions de CO₂',
  mileage: 'Kilométrage',
  service: 'Dernier entretien',
  inspection: 'Contrôle technique',
  keys: 'Nombre de clés',
}

const SECTION_HEADERS = new Set([
  'identification', 'etat et historique', 'motorisation', 'carrosserie et interieur',
  'fiche du vehicule', 'scheda del veicolo', 'identificazione', 'stato e storico',
  'carrozzeria e interni', 'dati tecnici',
])

function descriptionFacts(description: string | undefined): Map<string, string> {
  const values = new Map<string, string>()
  for (const rawLine of String(description ?? '').split(/\r?\n/)) {
    const line = rawLine.trim()
    const separator = line.indexOf(':')
    if (separator < 1) continue
    const key = normalizeKey(line.slice(0, separator))
    const canonical = ALIASES[key]
    if (!canonical) continue
    const value = line.slice(separator + 1).trim()
    if (value && !values.has(canonical)) values.set(canonical, value)
  }
  return values
}

function technicalFacts(data: Record<string, string> | null | undefined): Map<string, string> {
  const values = new Map<string, string>()
  for (const [rawKey, rawValue] of Object.entries(data ?? {})) {
    const canonical = ALIASES[normalizeKey(rawKey)]
    const value = String(rawValue ?? '').trim()
    if (canonical && value && !values.has(canonical)) values.set(canonical, value)
  }
  return values
}

function findValue(facts: Map<string, string>, ...keys: string[]): string {
  for (const key of keys) {
    const value = facts.get(key)
    if (value) return value
  }
  return ''
}

export function vehicleFactGroups(vehicle: VehicleDTO): FactGroup[] {
  const tech = technicalFacts(vehicle.technicalData)
  const desc = descriptionFacts(vehicle.description)
  const get = (...keys: string[]) => findValue(tech, ...keys) || findValue(desc, ...keys)

  const groups: FactGroup[] = [
    {
      title: 'Identité',
      facts: [
        { label: LABELS.registered, value: get('registered') },
        { label: LABELS.production, value: get('production') || String(vehicle.year) },
        { label: LABELS.body, value: get('body') },
        { label: LABELS.doors, value: get('doors') },
        { label: LABELS.seats, value: get('seats') },
        { label: LABELS.exteriorColor, value: get('exteriorColor') || vehicle.color },
        { label: LABELS.interiorColor, value: get('interiorColor') },
        { label: 'Marque', value: vehicle.brandKey || vehicle.name.split(' ')[0] },
      ],
    },
    {
      title: 'Motorisation',
      facts: [
        { label: LABELS.fuel, value: get('fuel') || vehicle.version.split(' · ')[0] },
        { label: LABELS.displacement, value: get('displacement') },
        { label: LABELS.power, value: get('power') || vehicle.version.split(' · ')[2] || '' },
        { label: LABELS.gearbox, value: get('gearbox') || vehicle.gearbox },
        { label: LABELS.emissionStandard, value: get('emissionStandard') },
        { label: LABELS.co2, value: get('co2') },
      ],
    },
    {
      title: 'Historique',
      facts: [
        { label: LABELS.mileage, value: get('mileage') },
        { label: LABELS.service, value: get('service') },
        { label: LABELS.inspection, value: get('inspection') },
        { label: LABELS.keys, value: get('keys') },
        { label: 'Garantie', value: vehicle.warranty || '' },
        { label: 'Localisation', value: vehicle.location || '' },
      ],
    },
  ]

  return groups
    .map(group => ({ ...group, facts: group.facts.filter(fact => fact.value.trim()) }))
    .filter(group => group.facts.length > 0)
}

/** Description débarrassée des champs déjà présentés dans les caractéristiques. */
export function readableDescription(description: string | undefined): string {
  const lines = String(description ?? '')
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean)

  const kept = lines.filter(line => {
    const normalized = normalizeKey(line)
    if (SECTION_HEADERS.has(normalized)) return false
    const separator = line.indexOf(':')
    if (separator > 0 && ALIASES[normalizeKey(line.slice(0, separator))]) return false
    return true
  })

  return kept.join('\n')
}

/** Sélection des véhicules réellement proches, plutôt que les premiers du stock. */
export function relatedVehicles(vehicle: VehicleDTO, vehicles: VehicleDTO[], count = 3): VehicleDTO[] {
  const others = vehicles.filter(item => item.id !== vehicle.id && !item.isSold)
  const scored = others.map(item => {
    let score = 0
    if (item.brandKey === vehicle.brandKey) score += 6
    else if (vehicle.name.split(' ')[0] === item.name.split(' ')[0]) score += 4
    if (item.category === vehicle.category) score += 3
    const priceGap = Math.abs(item.price - vehicle.price) / Math.max(vehicle.price, 1)
    if (priceGap <= 0.2) score += 3
    else if (priceGap <= 0.4) score += 1
    const yearGap = Math.abs(item.year - vehicle.year)
    if (yearGap <= 2) score += 2
    else if (yearGap <= 5) score += 1
    if (item.fuel === vehicle.fuel) score += 2
    if (item.transmission === vehicle.transmission) score += 1
    return { item, score }
  })

  scored.sort((a, b) => b.score - a.score || a.item.price - b.item.price)
  return scored.slice(0, count).map(entry => entry.item)
}
