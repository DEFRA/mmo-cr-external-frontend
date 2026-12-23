import { t } from '#/server/common/helpers/i18n/translator.js'

import Boom from '@hapi/boom'
import { getJourneyState, setJourneyState } from './navigation.js'
import { catchRecordService, liveCatchRecords } from './catch-record-service.js'
import { getPortCatalogue, portSearchLabel } from '../ports/ports-list.js'
import { forEachSequentially } from '../sequential.js'

function vesselInput(request) {
  const vesselId = getJourneyState(request).selectedVesselId
  if (!vesselId) {
    throw Boom.badRequest(t('catchRecord.error.selectVesselForFavourites'), {
      catchRecordError: true
    })
  }
  return { ...catchRecordService(request), vesselId }
}

function gearMeasurementsById(result) {
  return Object.fromEntries(
    Object.entries(result.favouriteGearMeasurements).map(([gearId, values]) => [
      gearId,
      Object.fromEntries(
        values.map(({ characteristicId, value }) => [characteristicId, value])
      )
    ])
  )
}

function gearMeasurementPayload(values) {
  return Object.entries(values).map(([characteristicId, value]) => ({
    characteristicId,
    value
  }))
}

export async function loadFavouriteGears(request) {
  if (!liveCatchRecords()) {
    return getJourneyState(request)
  }
  const state = getJourneyState(request)
  if (!state.selectedVesselId) {
    return setJourneyState(request, {
      favouriteGearIds: [],
      favouriteGearMeasurements: {}
    })
  }
  const { client, ...input } = vesselInput(request)
  const result = await client.listFavouriteGears(input)
  return setJourneyState(request, {
    favouriteGearIds: result.favouriteGearIds,
    favouriteGearMeasurements: gearMeasurementsById(result)
  })
}

export async function addFavouriteGear(request, id, values = {}) {
  if (!liveCatchRecords()) {
    return getJourneyState(request)
  }
  const { client, ...input } = vesselInput(request)
  const result = await client.addFavouriteGear({
    ...input,
    gearId: id,
    ...(Object.keys(values).length && {
      measurements: gearMeasurementPayload(values)
    })
  })
  return setJourneyState(request, {
    favouriteGearIds: result.favouriteGearIds,
    favouriteGearMeasurements: gearMeasurementsById(result)
  })
}

// Fixed measurements are kept with the favourite so they are only asked once.
export async function saveFavouriteGearMeasurements(request, gearId, values) {
  if (!Object.keys(values).length) {
    return getJourneyState(request)
  }
  const state = getJourneyState(request)
  const saved = state.favouriteGearMeasurements || {}
  if (liveCatchRecords()) {
    if (
      !state.favouriteGearIds?.includes(gearId) ||
      Object.entries(values).every(
        ([id, value]) => saved[gearId]?.[id] === value
      )
    ) {
      return state
    }
    return addFavouriteGear(request, gearId, { ...saved[gearId], ...values })
  }
  return setJourneyState(request, {
    favouriteGearMeasurements: {
      ...saved,
      [gearId]: { ...saved[gearId], ...values }
    }
  })
}

export async function removeFavouriteGears(request, ids) {
  if (!liveCatchRecords()) {
    return getJourneyState(request)
  }
  const { client, ...input } = vesselInput(request)
  await forEachSequentially(ids, (gearId) =>
    client.removeFavouriteGear({ ...input, gearId })
  )
  const state = await loadFavouriteGears(request)
  return setJourneyState(request, {
    favouriteGearMeasurements: Object.fromEntries(
      Object.entries(state.favouriteGearMeasurements).filter(
        ([id]) => !ids.includes(id)
      )
    )
  })
}

export async function loadFavouriteSpecies(request) {
  if (!liveCatchRecords()) {
    return getJourneyState(request)
  }
  const state = getJourneyState(request)
  const { client, ...input } = state.selectedVesselId
    ? vesselInput(request)
    : {}
  const ids = client
    ? (await client.listFavouriteSpecies(input)).favouriteSpeciesIds
    : []
  return setJourneyState(request, {
    favouriteSpeciesIds: ids,
    availableSpeciesIds: ids
  })
}

export async function addFavouriteSpecies(request, id) {
  if (!liveCatchRecords()) {
    return getJourneyState(request)
  }
  const { client, ...input } = vesselInput(request)
  const result = await client.addFavouriteSpecies({ ...input, speciesId: id })
  return setJourneyState(request, {
    favouriteSpeciesIds: result.favouriteSpeciesIds,
    availableSpeciesIds: result.favouriteSpeciesIds
  })
}

export async function removeFavouriteSpecies(request, ids) {
  if (!liveCatchRecords()) {
    return getJourneyState(request)
  }
  const { client, ...input } = vesselInput(request)
  await forEachSequentially(ids, (speciesId) =>
    client.removeFavouriteSpecies({ ...input, speciesId })
  )
  return loadFavouriteSpecies(request)
}

function storePorts(request, ids, catalogue) {
  const ports = ids.map((id) => catalogue.find((port) => port.id === id))
  if (ports.some((port) => !port)) {
    throw Boom.conflict(t('catchRecord.error.favouritePortUnavailable'), {
      catchRecordError: true
    })
  }
  return setJourneyState(request, {
    favouritePortIds: ids,
    favouritePorts: ports.map((port) => port.code),
    accountPortsUsed: ports.map((port) => portSearchLabel(port, catalogue))
  })
}

export async function loadFavouritePorts(request, catalogue) {
  if (!liveCatchRecords()) {
    return getJourneyState(request)
  }
  const ports = catalogue ?? (await getPortCatalogue())
  const vesselId = getJourneyState(request).selectedVesselId
  const { client, ...input } = vesselId ? vesselInput(request) : {}
  return storePorts(
    request,
    client ? (await client.listFavouritePorts(input)).favouritePortIds : [],
    ports
  )
}

export async function addFavouritePort(request, id, catalogue) {
  if (!liveCatchRecords()) {
    return getJourneyState(request)
  }
  const { client, ...input } = vesselInput(request)
  const result = await client.addFavouritePort({ ...input, portId: id })
  return storePorts(request, result.favouritePortIds, catalogue)
}

export async function removeFavouritePorts(request, ids, catalogue) {
  if (!liveCatchRecords()) {
    return getJourneyState(request)
  }
  const { client, ...input } = vesselInput(request)
  await forEachSequentially(ids, (portId) =>
    client.removeFavouritePort({ ...input, portId })
  )
  return loadFavouritePorts(request, catalogue)
}
