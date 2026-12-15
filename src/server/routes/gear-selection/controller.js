import { t } from '#/server/common/helpers/i18n/translator.js'

import Joi from 'joi'

import {
  catchRecordCaption,
  getJourneyState,
  gearPath,
  incompleteGearPath,
  catchDetailsForSelectedGears,
  setJourneyState
} from '#/server/common/helpers/journey/navigation.js'
import {
  formatGearMeasurements,
  getFavouriteGearIds,
  getFavouriteGearMeasurements,
  getFavouriteGearOptions,
  getGearCatalogue,
  migrateGearJourneyState,
  pickFixedMeasurementValues,
  tripGearMeasurements
} from '#/server/common/helpers/gear/favourite-gear.js'
import {
  isBlankMeasurement,
  validateMeasurement
} from '#/server/common/helpers/gear/measurement-validation.js'
import { statusCodes } from '#/server/common/constants/status-codes.js'
import { loadFavouriteGears } from '#/server/common/helpers/journey/session-favourites.js'

const pageTitle = () => t('web.gear-selection.controller.js.copy.27.1')
const titleText = () => t('common.errorSummary.title')

// Pots keeps its own dedicated potsHauled/potsInWater fields (wired into
// check-answers/records elsewhere) - every other gear type with a catalogue
// `measurements` config gets the same conditionally-revealed-input pattern,
// generalised here instead of hardcoded to a single gear id. Fixed measurements
// come from the favourite, so only those without a saved value are asked here.
function measurableOptionsOf(gearId, catalogue, favouriteMeasurements = {}) {
  if (gearId === 'pots') {
    return []
  }

  return tripGearMeasurements(
    catalogue.find((gear) => gear.id === gearId),
    favouriteMeasurements[gearId]
  )
}

function measurementFieldName(gearId, measurementId) {
  return `${gearId}-${measurementId}`
}

function gearMeasurementItems(
  gearId,
  values,
  catalogue,
  favouriteMeasurements
) {
  return measurableOptionsOf(gearId, catalogue, favouriteMeasurements).map(
    (measurement) => ({
      id: measurementFieldName(gearId, measurement.id),
      label: measurement.label,
      value: values[measurement.id]
    })
  )
}

function gearCheckboxItems(
  selectedGearIds,
  favouriteOptions,
  catalogue,
  measurementDetailsByGearId,
  favouriteGearMeasurements = {}
) {
  const details = measurementDetailsByGearId || {}
  return favouriteOptions.map((option) => {
    const savedMeasurements = formatGearMeasurements(
      option,
      favouriteGearMeasurements[option.id]
    )
    const optionHint =
      option.hint === 'Hint text' ? t('gear.hint.handlines') : option.hint
    return {
      value: option.id,
      text: option.label,
      hint: savedMeasurements.length
        ? savedMeasurements.join(', ')
        : optionHint,
      checked: selectedGearIds.includes(option.id),
      measurements: gearMeasurementItems(
        option.id,
        details[option.id] || {},
        catalogue,
        favouriteGearMeasurements
      )
    }
  })
}

function defaultMeasurementDetails(journeyState) {
  const defaults = getFavouriteGearMeasurements(journeyState)
  const details = { ...defaults }
  for (const [gearId, values] of Object.entries(
    journeyState.gearMeasurementDetails || {}
  )) {
    details[gearId] = { ...defaults[gearId], ...values }
  }
  return details
}

function viewContext(request, catalogue, overrides = {}) {
  const journeyState = migrateGearJourneyState(request, catalogue)
  const selectedGearIds = journeyState.selectedGearIds || []
  const favouriteOptions = getFavouriteGearOptions(
    [
      ...new Set([
        ...getFavouriteGearIds(journeyState, catalogue),
        ...(journeyState.journeyGearIds || []),
        ...selectedGearIds
      ])
    ],
    catalogue
  )

  return {
    pageTitle: pageTitle(),
    heading: pageTitle(),
    caption: catchRecordCaption(request),
    backLink: {
      href: '/return-port',
      text: t('header.back')
    },
    gearCheckboxItems: gearCheckboxItems(
      selectedGearIds,
      favouriteOptions,
      catalogue,
      defaultMeasurementDetails(journeyState),
      getFavouriteGearMeasurements(journeyState)
    ),
    potsDetails: journeyState.potsDetails || {},
    ...overrides
  }
}

function normalizeGearIds(rawValue) {
  if (rawValue === undefined) {
    return []
  }

  return Array.isArray(rawValue) ? rawValue : [rawValue]
}

function renderWithErrors(
  request,
  h,
  catalogue,
  {
    errorSummary,
    fieldErrors,
    selectedGearIds,
    potsDetails,
    measurementDetailsByGearId
  }
) {
  const journeyState = migrateGearJourneyState(request, catalogue)
  const favouriteOptions = getFavouriteGearOptions(
    [
      ...new Set([
        ...getFavouriteGearIds(journeyState, catalogue),
        ...(journeyState.journeyGearIds || []),
        ...(journeyState.selectedGearIds || [])
      ])
    ],
    catalogue
  )

  return h
    .view(
      'gear-selection/index',
      viewContext(request, catalogue, {
        errorSummary,
        fieldErrors,
        ...(selectedGearIds && {
          gearCheckboxItems: gearCheckboxItems(
            selectedGearIds,
            favouriteOptions,
            catalogue,
            measurementDetailsByGearId ||
              defaultMeasurementDetails(journeyState),
            getFavouriteGearMeasurements(journeyState)
          )
        }),
        ...(potsDetails && { potsDetails })
      })
    )
    .code(statusCodes.badRequest)
    .takeover()
}

function validateGearMeasurements(
  gearIds,
  payload,
  catalogue,
  favouriteMeasurements
) {
  const errorList = []
  const fieldErrors = {}
  const measurementDetailsByGearId = {}

  for (const gearId of gearIds) {
    const measurements = measurableOptionsOf(
      gearId,
      catalogue,
      favouriteMeasurements
    )

    if (!measurements.length) {
      continue
    }

    measurementDetailsByGearId[gearId] = {}

    for (const measurement of measurements) {
      const fieldName = measurementFieldName(gearId, measurement.id)
      const rawValue = payload[fieldName]

      // Unlike Pots (mandatory), these generalised fields are optional -
      // only validate the format when the user has actually entered something.
      if (isBlankMeasurement(rawValue)) {
        continue
      }

      const { value, error } = validateMeasurement(rawValue, measurement)

      if (error) {
        errorList.push({ text: error, href: `#${fieldName}` })
        fieldErrors[fieldName] = error
      } else {
        measurementDetailsByGearId[gearId][measurement.id] = value
      }
    }
  }

  return { errorList, fieldErrors, measurementDetailsByGearId }
}

function rawGearMeasurementDetails(
  gearIds,
  payload,
  catalogue,
  favouriteMeasurements
) {
  const details = {}

  for (const gearId of gearIds) {
    const measurements = measurableOptionsOf(
      gearId,
      catalogue,
      favouriteMeasurements
    )

    if (!measurements.length) {
      continue
    }

    details[gearId] = {}

    for (const measurement of measurements) {
      details[gearId][measurement.id] =
        payload[measurementFieldName(gearId, measurement.id)]
    }
  }

  return details
}

function validatePots(payload, catalogue) {
  const errorList = []
  const fieldErrors = {}
  const potsValues = {}
  const measurements = catalogue.find((gear) => gear.id === 'pots').measurements
  for (const [index, field] of ['potsHauled', 'potsInWater'].entries()) {
    const { value, error } = validateMeasurement(
      payload[field],
      measurements[index]
    )
    potsValues[field] = value
    if (error) {
      errorList.push({ text: error, href: `#${field}` })
      fieldErrors[field] = error
    }
  }
  return { errorList, fieldErrors, potsValues }
}

function validateSelectedGearDetails(
  gearIds,
  payload,
  catalogue,
  favouriteMeasurements
) {
  const result = validateGearMeasurements(
    gearIds,
    payload,
    catalogue,
    favouriteMeasurements
  )
  if (!gearIds.includes('pots')) {
    return result
  }
  const pots = validatePots(payload, catalogue)
  result.errorList.unshift(...pots.errorList)
  result.fieldErrors = { ...pots.fieldErrors, ...result.fieldErrors }
  return { ...result, potsValues: pots.potsValues }
}

// Fixed values entered here are saved back to the favourite. Each gear's trip
// details also take its favourite fixed values so they are submitted with the trip.
function selectedGearMeasurements(gearIds, catalogue, currentState, details) {
  const favouriteGearMeasurements = {
    ...getFavouriteGearMeasurements(currentState)
  }
  const gearMeasurementDetails = { ...currentState.gearMeasurementDetails }

  for (const gearId of gearIds) {
    const option = catalogue.find((gear) => gear.id === gearId)
    const entered = details.measurementDetailsByGearId[gearId]
    const enteredFixed = pickFixedMeasurementValues(option, entered)
    if (Object.keys(enteredFixed).length) {
      favouriteGearMeasurements[gearId] = {
        ...favouriteGearMeasurements[gearId],
        ...enteredFixed
      }
    }
    const fixedValues = pickFixedMeasurementValues(
      option,
      favouriteGearMeasurements[gearId]
    )
    if (entered || Object.keys(fixedValues).length) {
      gearMeasurementDetails[gearId] = { ...entered, ...fixedValues }
    }
  }

  return { favouriteGearMeasurements, gearMeasurementDetails }
}

function saveSelectedGears(request, gearIds, catalogue, currentState, details) {
  setJourneyState(request, {
    selectedGearIds: gearIds,
    selectedGearNamesById: Object.fromEntries(
      gearIds.map((id) => {
        const gear = catalogue.find((item) => item.id === id)
        return [id, gear.name || gear.label]
      })
    ),
    gearLabelsById: Object.fromEntries(
      gearIds.map((id) => {
        const gear = catalogue.find((item) => item.id === id)
        return [id, gear.label || gear.name]
      })
    ),
    catchDetailsByGearId: catchDetailsForSelectedGears(request, gearIds),
    potsDetails: details.potsValues ?? currentState.potsDetails,
    ...selectedGearMeasurements(gearIds, catalogue, currentState, details)
  })
}

export const gearSelectionController = {
  async handler(request, h) {
    await loadFavouriteGears(request)
    const vesselLengthMetres =
      getJourneyState(request).selectedVesselLengthOverallMetres
    const catalogue = await getGearCatalogue({ vesselLengthMetres })
    return h.view('gear-selection/index', viewContext(request, catalogue))
  }
}

export const gearSelectionSubmitController = {
  options: {
    validate: {
      payload: Joi.object({
        gearIds: Joi.alternatives()
          .try(Joi.array().items(Joi.string()).min(1), Joi.string())
          .required(),
        potsHauled: Joi.string().allow(''),
        potsInWater: Joi.string().allow('')
      }).unknown(true),
      async failAction(request, h) {
        await loadFavouriteGears(request)
        const catalogue = await getGearCatalogue({
          vesselLengthMetres:
            getJourneyState(request).selectedVesselLengthOverallMetres
        })
        const errorText = t('catchRecord.selectGear.validation.none')

        return renderWithErrors(request, h, catalogue, {
          errorSummary: {
            titleText: titleText(),
            errorList: [{ text: errorText, href: '#gearIds' }]
          },
          fieldErrors: { gearIds: errorText },
          selectedGearIds: normalizeGearIds(request.payload.gearIds)
        })
      }
    }
  },
  async handler(request, h) {
    await loadFavouriteGears(request)
    const vesselLengthMetres =
      getJourneyState(request).selectedVesselLengthOverallMetres
    const catalogue = await getGearCatalogue({ vesselLengthMetres })
    const currentState = migrateGearJourneyState(request, catalogue)
    const { gearIds: rawGearIds, potsHauled, potsInWater } = request.payload
    const gearIds = [
      ...new Set(Array.isArray(rawGearIds) ? rawGearIds : [rawGearIds])
    ]
    const validGearIds = new Set(catalogue.map((gear) => gear.id))
    if (!gearIds.length || gearIds.some((id) => !validGearIds.has(id))) {
      const errorText = t('web.gear-selection.controller.js.copy.348.1')
      return renderWithErrors(request, h, catalogue, {
        errorSummary: {
          titleText: titleText(),
          errorList: [{ text: errorText, href: '#gearIds' }]
        },
        fieldErrors: { gearIds: errorText },
        selectedGearIds: gearIds
      })
    }
    const potsSelected = gearIds.includes('pots')
    const favouriteMeasurements = getFavouriteGearMeasurements(currentState)

    const details = validateSelectedGearDetails(
      gearIds,
      request.payload,
      catalogue,
      favouriteMeasurements
    )
    const { errorList, fieldErrors } = details

    if (errorList.length) {
      return renderWithErrors(request, h, catalogue, {
        errorSummary: { titleText: titleText(), errorList },
        fieldErrors,
        selectedGearIds: gearIds,
        potsDetails: potsSelected ? { potsHauled, potsInWater } : undefined,
        measurementDetailsByGearId: rawGearMeasurementDetails(
          gearIds,
          request.payload,
          catalogue,
          favouriteMeasurements
        )
      })
    }

    saveSelectedGears(request, gearIds, catalogue, currentState, details)

    const nextPath =
      request.query?.return === '/check-answers'
        ? incompleteGearPath(request) || '/check-answers'
        : gearPath(request, '/statistical-area', gearIds[0])
    return h.redirect(nextPath).code(statusCodes.seeOther)
  }
}
