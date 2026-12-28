import { t } from '#/server/common/helpers/i18n/translator.js'

import Joi from 'joi'

import {
  catchRecordCaption,
  getGearJourneyState as getJourneyState,
  gearPageContext,
  gearPath,
  resolveNextPath,
  setGearJourneyState as setJourneyState
} from '#/server/common/helpers/journey/navigation.js'
import { getData } from '#/server/common/data/get-data.js'
import { statusCodes } from '#/server/common/constants/status-codes.js'
import { offlineMapSubrectangles } from '#/server/common/data/offline-map-subrectangles.js'
import { offlineMapPorts } from '#/server/common/data/offline-map-ports.js'
import { config } from '#/config/config.js'
import { currentAccessToken } from '#/server/common/helpers/auth/request-context.js'
import { createMapStatisticalAreasReferenceDataClient } from '#/server/common/clients/map-statistical-areas-reference-data.js'
import { statisticalAreaContent } from '#/server/common/helpers/journey/statistical-area-content.js'
import { statisticalAreaCode } from '#/server/common/helpers/journey/catch-record-mapping.js'

const templatePath = 'statistical-area-other/index'
const subrectangleFormat = /^\d{2}[A-Z]\d{2}$/i
const selectionErrorText = () => t('statisticalAreaOther.error.select')
const subrectangleFormatErrorText = () => t('statisticalAreaOther.error.format')
const subrectangleErrorText = () => t('statisticalAreaOther.error.invalid')
const errorSummaryTitle = () => t('common.errorSummary.title')
const alternativeStatisticalAreaHref = '#alternativeStatisticalArea'
const nearbyAreaCount = 9
const statisticalAreasClient = createMapStatisticalAreasReferenceDataClient({
  serviceUrl: config.get('referenceData.serviceUrl'),
  token: currentAccessToken,
  timeoutMs: config.get('referenceData.timeoutMs')
})

async function apiSubrectangle(code) {
  try {
    const result = await statisticalAreasClient.getCollection({ code })
    const match = result.body.features.find(
      (feature) => feature.properties.code.toUpperCase() === code.toUpperCase()
    )
    if (!match) {
      return undefined
    }
    const { feature: selectedFeature } =
      await statisticalAreasClient.getFeature(match.id)
    const centroid = selectedFeature.properties.centroid
    return centroid ? [centroid.longitude, centroid.latitude] : undefined
  } catch {
    return undefined
  }
}

function closestSubareas(portCoordinate) {
  return [...offlineMapSubrectangles.entries()]
    .toSorted(
      ([, first], [, second]) =>
        (first.coordinate[0] - portCoordinate[0]) ** 2 +
        (first.coordinate[1] - portCoordinate[1]) ** 2 -
        ((second.coordinate[0] - portCoordinate[0]) ** 2 +
          (second.coordinate[1] - portCoordinate[1]) ** 2)
    )
    .slice(0, nearbyAreaCount)
    .map(([code]) => code)
}

function areaRadioItems(codes, selectedArea) {
  return [
    ...codes.map((code) => ({
      value: code,
      text: code,
      checked: code === selectedArea
    })),
    {
      value: 'other',
      text: t('common.other'),
      checked: selectedArea === 'other'
    }
  ]
}

const COORDINATE_DECIMAL_PLACES = 4

function formatCoordinate([longitude, latitude]) {
  return `${latitude.toFixed(COORDINATE_DECIMAL_PLACES)}, ${longitude.toFixed(COORDINATE_DECIMAL_PLACES)}`
}

function resolveSelectedAreaCoordinatesText(
  selectedArea,
  alternativeStatisticalArea
) {
  const code =
    selectedArea === 'other'
      ? alternativeStatisticalArea?.toUpperCase()
      : selectedArea

  if (!code) {
    return undefined
  }

  const subrectangle = offlineMapSubrectangles.get(code)
  return subrectangle ? formatCoordinate(subrectangle.coordinate) : undefined
}

function departurePortCoordinate(journeyState) {
  const departurePort = getData('ports').find(
    (port) => port.code === journeyState.departurePort
  )
  const departurePortName =
    journeyState.portNamesByCode?.[journeyState.departurePort] ||
    departurePort?.name ||
    'Hastings'
  return (
    journeyState.portCoordinatesByCode?.[journeyState.departurePort] ||
    offlineMapPorts.get(departurePortName.toLowerCase())
  )
}

function restoredAreaCode(journeyState) {
  const savedArea = statisticalAreaCode(journeyState)
  return savedArea && savedArea !== 'other'
    ? savedArea.toUpperCase()
    : undefined
}

function resolveSelectedArea(journeyState, restoredArea, nearbyAreaCodes) {
  if (journeyState.selectedAlternativeAreaOption === 'other') {
    return 'other'
  }
  if (!restoredArea) {
    return journeyState.selectedAlternativeAreaOption
  }
  return nearbyAreaCodes.includes(restoredArea) ? restoredArea : 'other'
}

function savedAlternativeArea(journeyState, restoredArea, selectedArea) {
  if (selectedArea !== 'other') {
    return ''
  }
  return restoredArea || journeyState.alternativeStatisticalArea || ''
}

async function viewContext(request, overrides = {}) {
  const journeyState = getJourneyState(request)
  const gearContext = gearPageContext(request)
  const portCoordinate = departurePortCoordinate(journeyState)
  const nearbyAreaCodes = portCoordinate ? closestSubareas(portCoordinate) : []
  const restoredArea = restoredAreaCode(journeyState)
  // Submitted values (e.g. on validation errors) take precedence over saved state
  const selectedArea = Object.hasOwn(overrides, 'selectedArea')
    ? overrides.selectedArea
    : resolveSelectedArea(journeyState, restoredArea, nearbyAreaCodes)
  const alternativeStatisticalArea = Object.hasOwn(
    overrides,
    'alternativeStatisticalArea'
  )
    ? overrides.alternativeStatisticalArea
    : savedAlternativeArea(journeyState, restoredArea, selectedArea)

  return {
    ...(await statisticalAreaContent(journeyState, {
      manualEntry: true,
      gearId: gearContext.gearId
    })),
    ...gearContext,
    caption: catchRecordCaption(request),
    backLink: {
      href: gearPath(
        request,
        '/statistical-area',
        undefined,
        request.query?.return
      ),
      text: t('header.back')
    },
    areaOptions: areaRadioItems(nearbyAreaCodes, selectedArea),
    selectedArea,
    alternativeStatisticalArea,
    selectedAreaCoordinatesText: resolveSelectedAreaCoordinatesText(
      selectedArea,
      alternativeStatisticalArea
    ),
    ...overrides
  }
}

export const statisticalAreaOtherController = {
  async handler(request, h) {
    return h.view(templatePath, await viewContext(request))
  }
}

async function handleKnownAreaSelection(request, h, statisticalArea) {
  const apiCoordinate = await apiSubrectangle(statisticalArea)
  const offlineArea = offlineMapSubrectangles.get(statisticalArea)
  const coordinate = apiCoordinate || offlineArea?.coordinate
  if (!coordinate) {
    return h.response().code(statusCodes.badRequest)
  }

  setJourneyState(request, {
    statAreaBranch: 'other',
    selectedAlternativeAreaOption: statisticalArea,
    alternativeStatisticalArea: null,
    alternativeStatisticalAreaCoordinates: coordinate
  })

  return h
    .redirect(resolveNextPath(request, '/species-selection'))
    .code(statusCodes.seeOther)
}

async function handleManualAreaSubmission(request, h) {
  const submitted = request.payload.alternativeStatisticalArea
    .trim()
    .toUpperCase()

  if (!subrectangleFormat.test(submitted)) {
    return h
      .view(
        templatePath,
        await viewContext(request, {
          errorSummary: {
            titleText: errorSummaryTitle(),
            errorList: [
              {
                text: subrectangleFormatErrorText(),
                href: alternativeStatisticalAreaHref
              }
            ]
          },
          fieldErrors: {
            alternativeStatisticalArea: subrectangleFormatErrorText()
          },
          selectedArea: 'other',
          alternativeStatisticalArea: submitted
        })
      )
      .code(statusCodes.badRequest)
      .takeover()
  }

  const apiCoordinate = await apiSubrectangle(submitted)
  const selectedSubrectangle = offlineMapSubrectangles.get(submitted)
  const coordinate = apiCoordinate || selectedSubrectangle?.coordinate

  if (!coordinate) {
    return h
      .view(
        templatePath,
        await viewContext(request, {
          errorSummary: {
            titleText: errorSummaryTitle(),
            errorList: [
              {
                text: subrectangleErrorText(),
                href: alternativeStatisticalAreaHref
              }
            ]
          },
          fieldErrors: {
            alternativeStatisticalArea: subrectangleErrorText()
          },
          selectedArea: 'other',
          alternativeStatisticalArea: submitted
        })
      )
      .code(statusCodes.badRequest)
      .takeover()
  }

  setJourneyState(request, {
    statAreaBranch: 'other',
    selectedAlternativeAreaOption: 'other',
    alternativeStatisticalArea: submitted,
    alternativeStatisticalAreaCoordinates: coordinate
  })

  return h
    .redirect(resolveNextPath(request, '/species-selection'))
    .code(statusCodes.seeOther)
}

export const statisticalAreaOtherSubmitController = {
  options: {
    validate: {
      payload: Joi.object({
        statisticalArea: Joi.string().required(),
        alternativeStatisticalArea: Joi.string()
          .trim()
          .when('statisticalArea', {
            is: 'other',
            then: Joi.required(),
            otherwise: Joi.allow('')
          })
      }),
      async failAction(request, h) {
        const isManualEntry = request.payload.statisticalArea === 'other'
        const errorText = isManualEntry
          ? subrectangleErrorText()
          : selectionErrorText()
        const errorField = isManualEntry
          ? 'alternativeStatisticalArea'
          : 'statisticalArea'
        const errorHref = isManualEntry
          ? alternativeStatisticalAreaHref
          : '#statisticalArea'

        return h
          .view(
            templatePath,
            await viewContext(request, {
              errorSummary: {
                titleText: errorSummaryTitle(),
                errorList: [{ text: errorText, href: errorHref }]
              },
              fieldErrors: { [errorField]: errorText },
              selectedArea: request.payload.statisticalArea,
              alternativeStatisticalArea:
                request.payload.alternativeStatisticalArea
            })
          )
          .code(statusCodes.badRequest)
          .takeover()
      }
    }
  },
  async handler(request, h) {
    const { statisticalArea } = request.payload
    if (statisticalArea !== 'other') {
      return handleKnownAreaSelection(request, h, statisticalArea)
    }
    return handleManualAreaSubmission(request, h)
  }
}
