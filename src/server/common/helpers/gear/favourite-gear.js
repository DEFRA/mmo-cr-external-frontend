import Boom from '@hapi/boom'

import { config } from '#/config/config.js'
import { referenceDataError } from '#/server/common/helpers/reference-data/reference-data-error.js'
import { currentAccessToken } from '#/server/common/helpers/auth/request-context.js'
import { createGearsReferenceDataClient } from '#/server/common/clients/gears-reference-data.js'
import { getData } from '#/server/common/data/get-data.js'
import {
  getJourneyState,
  setJourneyState
} from '#/server/common/helpers/journey/navigation.js'
import { t } from '#/server/common/helpers/i18n/translator.js'
import { localizeMeasurementText } from './measurement-text.js'

const client = createGearsReferenceDataClient({
  serviceUrl: config.get('referenceData.serviceUrl'),
  token: currentAccessToken,
  timeoutMs: config.get('referenceData.timeoutMs')
})
const legacyGearCatalogue = getData('gearCatalogue')
const legacyPotsOption = legacyGearCatalogue.find((gear) => gear.id === 'pots')

// Matched by Reference Data code or, for the legacy walkthrough catalogue, by measurement id.
const MESH_SIZE_MEASUREMENTS = new Set(['ME', 'meshSize'])
const isMeshSize = (measurement) =>
  MESH_SIZE_MEASUREMENTS.has(measurement.code) ||
  MESH_SIZE_MEASUREMENTS.has(measurement.id)

// Mesh size is always the first measurement question.
function meshSizeFirst(measurements) {
  return [
    ...measurements.filter(isMeshSize),
    ...measurements.filter((item) => !isMeshSize(item))
  ]
}

// The mobile view does not say which characteristics are fixed, so it is read
// from the canonical view's applicableCharacteristics.
function fixedMeasurementIdsByGearId(canonicalGears) {
  return new Map(
    canonicalGears.map((gear) => [
      gear.id,
      new Set(
        (gear.applicableCharacteristics || [])
          .filter((entry) => entry.fixed === true)
          .map((entry) => entry.characteristicId)
      )
    ])
  )
}

function withMeasurementMessages(gear, fixedMeasurementIds) {
  const legacy = legacyGearCatalogue.find((option) => option.id === gear.id)
  return {
    ...gear,
    measurements: meshSizeFirst(gear.measurements).map((measurement) => {
      const legacyMeasurement = legacy?.measurements?.find(
        (option) => option.id === measurement.id
      )
      const label = localizeMeasurementText(measurement.label)
      return {
        ...measurement,
        fixed: Boolean(fixedMeasurementIds?.has(measurement.id)),
        label,
        emptyMessage: legacyMeasurement?.emptyMessage
          ? localizeMeasurementText(legacyMeasurement.emptyMessage)
          : t('gear.measurement.validation.empty', {
              measurement: label.toLowerCase()
            }),
        ...(legacyMeasurement?.invalidMessage && {
          invalidMessage: localizeMeasurementText(
            legacyMeasurement.invalidMessage
          )
        })
      }
    })
  }
}

function normalized(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
}

function migratedGearId(id, catalogue) {
  if (catalogue.some((gear) => gear.id === id)) {
    return id
  }
  const legacy = legacyGearCatalogue.find((gear) => gear.id === id)
  if (!legacy) {
    return undefined
  }
  const label = normalized(legacy.label)
  const matches = catalogue.filter(
    (gear) => normalized(gear.name) === label || normalized(gear.code) === label
  )
  return matches.length === 1 ? matches[0].id : undefined
}

export async function getGearCatalogue(filters = {}) {
  try {
    const [{ items }, canonical] = await Promise.all([
      client.getGears(filters),
      client.getGears({ view: 'canonical' })
    ])
    const fixedIdsByGearId = fixedMeasurementIdsByGearId(canonical.items)
    const catalogue =
      !config.get('catchRecording.enabled') &&
      legacyPotsOption &&
      !items.some(
        (gear) => gear.id === 'pots' || normalized(gear.name) === 'pots'
      )
        ? [...items, legacyPotsOption]
        : items
    return catalogue.map((gear) =>
      withMeasurementMessages(gear, fixedIdsByGearId.get(gear.id))
    )
  } catch (error) {
    throw referenceDataError(
      error,
      'Gear reference data is temporarily unavailable'
    )
  }
}

export async function getGearItem(id, options) {
  try {
    return await client.getGear(id, options)
  } catch (error) {
    throw referenceDataError(
      error,
      'Gear reference data is temporarily unavailable'
    )
  }
}

export function getFavouriteGearIds(journeyState, catalogue) {
  const ids = Array.isArray(journeyState?.favouriteGearIds)
    ? journeyState.favouriteGearIds
    : []
  return [
    ...new Set(ids.map((id) => migratedGearId(id, catalogue)).filter(Boolean))
  ]
}

export function getFavouriteGearOptions(favouriteGearIds, catalogue) {
  const byId = new Map(catalogue.map((gear) => [gear.id, gear]))
  return favouriteGearIds.map((id) => byId.get(id)).filter(Boolean)
}

export function findGearOptionByLabel(label, catalogue) {
  const normalizedLabel = normalized(label)
  const matches = catalogue.filter(
    (gear) =>
      normalized(gear.name) === normalizedLabel ||
      normalized(gear.code) === normalizedLabel
  )
  return matches.length === 1 ? matches[0] : undefined
}

export function getGearOptionById(id, catalogue) {
  return catalogue.find((gear) => gear.id === id)
}

export function getFavouriteGearMeasurements(journeyState) {
  return journeyState?.favouriteGearMeasurements || {}
}

function hasMeasurementValue(values, id) {
  return values?.[id] !== undefined && values[id] !== null && values[id] !== ''
}

// Fixed measurements stay the same for a gear, so they are captured once when
// it is added to favourites.
export function fixedGearMeasurements(option) {
  return (option?.measurements || []).filter(({ fixed }) => fixed)
}

// Non-fixed measurements change every trip. A fixed measurement is also asked
// on the trip when its favourite value has not been saved yet.
export function tripGearMeasurements(option, favouriteValues) {
  return (option?.measurements || []).filter(
    ({ id, fixed }) => !fixed || !hasMeasurementValue(favouriteValues, id)
  )
}

export function pickFixedMeasurementValues(option, values) {
  return Object.fromEntries(
    fixedGearMeasurements(option)
      .filter(({ id }) => hasMeasurementValue(values, id))
      .map(({ id }) => [id, values[id]])
  )
}

export function formatGearMeasurements(option, values) {
  return (option?.measurements || [])
    .filter(({ id }) => hasMeasurementValue(values, id))
    .map(({ id, label }) =>
      t('catchRecord.gear.measurement.summary', { label, value: values[id] })
    )
}

function assertSelectedGearsAvailable(state, catalogue) {
  if (
    config.get('catchRecording.enabled') &&
    state.selectedGearIds?.some(
      (id) => !catalogue.some((gear) => gear.id === id)
    )
  ) {
    throw Boom.conflict(t('gear.error.savedGearUnavailable'), {
      catchRecordError: true
    })
  }
}

function migratedGearIdList(ids, catalogue) {
  if (!Array.isArray(ids)) {
    return undefined
  }
  const migrated = [
    ...new Set(ids.map((id) => migratedGearId(id, catalogue)).filter(Boolean))
  ]
  const keepsSelection = migrated.length > 0 || ids.length === 0
  return keepsSelection && JSON.stringify(migrated) !== JSON.stringify(ids)
    ? migrated
    : undefined
}

function migratedGearIdKeys(values, catalogue) {
  if (!values) {
    return undefined
  }
  const migrated = Object.fromEntries(
    Object.entries(values).map(([id, value]) => [
      migratedGearId(id, catalogue) || id,
      value
    ])
  )
  return JSON.stringify(migrated) === JSON.stringify(values)
    ? undefined
    : migrated
}

export function migrateGearJourneyState(request, catalogue) {
  const state = getJourneyState(request)
  assertSelectedGearsAvailable(state, catalogue)
  const patch = {}
  for (const key of ['favouriteGearIds', 'selectedGearIds']) {
    const ids = migratedGearIdList(state[key], catalogue)
    if (ids) {
      patch[key] = ids
    }
  }
  for (const key of [
    'catchDetailsByGearId',
    'gearMeasurementDetails',
    'gearLabelsById'
  ]) {
    const migrated = migratedGearIdKeys(state[key], catalogue)
    if (migrated) {
      patch[key] = migrated
    }
  }
  return Object.keys(patch).length ? setJourneyState(request, patch) : state
}
