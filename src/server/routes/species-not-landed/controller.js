import { t } from '#/server/common/helpers/i18n/translator.js'

import Joi from 'joi'

import {
  catchRecordCaption,
  caughtSpeciesIds,
  getJourneyState,
  incompleteGearPath,
  resolveNextPath,
  setJourneyState
} from '#/server/common/helpers/journey/navigation.js'
import { getSpeciesPageData } from '#/server/common/helpers/species/species-list.js'
import {
  validateWeight,
  weightErrorMessage
} from '#/server/common/helpers/species/weight-validation.js'
import {
  ERROR_SUMMARY_TITLE,
  filterKnownSpeciesIds,
  noSpeciesSelectedError,
  normalizeSpeciesIds,
  speciesNameAndId,
  speciesWeightFromPayload
} from '#/server/common/helpers/species/species-form.js'
import { statusCodes } from '#/server/common/constants/status-codes.js'

const pageTitle = () => t('catchRecord.landingStorageSpecies.heading')

function speciesCheckboxItems(
  selectedSpeciesIds,
  speciesOptions,
  speciesWeights,
  fieldErrorsBySpecies
) {
  return speciesOptions.map((species) => ({
    value: species.id,
    text: species.text,
    checked: selectedSpeciesIds.includes(species.id),
    weights: speciesWeights[species.id] || {},
    fieldErrors: fieldErrorsBySpecies[species.id] || {}
  }))
}

function viewContext(request, speciesData, overrides = {}) {
  const { journeyState, speciesOptions } = speciesData
  const speciesNotLanded = journeyState.speciesNotLanded || {}
  const selectedSpeciesIds = Object.keys(speciesNotLanded)

  return {
    pageTitle: pageTitle(),
    heading: pageTitle(),
    caption: catchRecordCaption(request),
    backLink: {
      href:
        '/catch-not-landed' +
        (request.query?.return === '/check-answers'
          ? '?return=/check-answers'
          : ''),
      text: t('header.back')
    },
    speciesCheckboxItems: speciesCheckboxItems(
      selectedSpeciesIds,
      speciesOptions,
      speciesNotLanded,
      {}
    ),
    ...overrides
  }
}

function renderPage(request, h, speciesData, overrides, code = statusCodes.ok) {
  const response = h
    .view(
      'species-not-landed/index',
      viewContext(request, speciesData, overrides)
    )
    .code(code)

  return code === statusCodes.ok ? response : response.takeover()
}

function buildSpeciesWeightsFromPayload(payload, speciesOptions) {
  const speciesWeights = {}

  speciesOptions.forEach((species) => {
    speciesWeights[species.id] = {
      weightAboveMinimum: speciesWeightFromPayload(
        payload,
        'weightAboveMinimum',
        species
      )
    }
  })

  return speciesWeights
}

function validateSpeciesNotLandedWeights(
  speciesIds,
  speciesOptions,
  speciesWeights
) {
  const errorList = []
  const fieldErrorsBySpecies = {}

  speciesIds.forEach((speciesId) => {
    const speciesOption = speciesOptions.find(
      (option) => option.id === speciesId
    )
    const nameAndId = speciesNameAndId(speciesOption, speciesId)
    const weights = speciesWeights[speciesId] || {}

    const { valid, reason } = validateWeight(weights.weightAboveMinimum)
    if (!valid) {
      const errorText =
        reason === 'missing'
          ? t('speciesNotLanded.error.enterWeight')
          : weightErrorMessage(reason, nameAndId)
      errorList.push({
        text: errorText,
        href: `#weightAboveMinimum-${speciesId}`
      })
      fieldErrorsBySpecies[speciesId] = { weightAboveMinimum: errorText }
    }
  })

  return { errorList, fieldErrorsBySpecies }
}

function persistSpeciesNotLanded(request, speciesIds, speciesWeights) {
  const persistedSpeciesNotLanded = {}

  speciesIds.forEach((speciesId) => {
    persistedSpeciesNotLanded[speciesId] = {
      weightAboveMinimum: Number(speciesWeights[speciesId].weightAboveMinimum)
    }
  })

  setJourneyState(request, { speciesNotLanded: persistedSpeciesNotLanded })
}

export const speciesNotLandedController = {
  async handler(request, h) {
    const speciesData = await notLandedPageData(request)
    return h.view('species-not-landed/index', viewContext(request, speciesData))
  }
}

export const speciesNotLandedSubmitController = {
  options: {
    validate: {
      payload: Joi.object({
        speciesIds: Joi.alternatives()
          .try(Joi.array().items(Joi.string()), Joi.string())
          .allow('')
          .optional()
      }).unknown(true),
      async failAction(request, h) {
        const selectedSpeciesIds = normalizeSpeciesIds(
          request.payload.speciesIds
        )
        const speciesData = await notLandedPageData(request)
        const { journeyState, speciesOptions } = speciesData
        const errorText = t('common.submissionError')

        return renderPage(
          request,
          h,
          speciesData,
          {
            speciesCheckboxItems: speciesCheckboxItems(
              selectedSpeciesIds,
              speciesOptions,
              journeyState.speciesNotLanded || {},
              {}
            ),
            errorSummary: {
              titleText: ERROR_SUMMARY_TITLE,
              errorList: [{ text: errorText, href: '#speciesIds' }]
            }
          },
          statusCodes.badRequest
        )
      }
    }
  },
  async handler(request, h) {
    const speciesData = await notLandedPageData(request)
    const { speciesOptions } = speciesData
    const speciesIds = filterKnownSpeciesIds(
      normalizeSpeciesIds(request.payload.speciesIds),
      speciesOptions
    )
    const speciesWeights = buildSpeciesWeightsFromPayload(
      request.payload,
      speciesOptions
    )

    function rerender(extraOverrides, code = statusCodes.ok) {
      return renderPage(
        request,
        h,
        speciesData,
        {
          speciesCheckboxItems: speciesCheckboxItems(
            speciesIds,
            speciesOptions,
            speciesWeights,
            extraOverrides.fieldErrorsBySpecies || {}
          ),
          ...extraOverrides
        },
        code
      )
    }

    if (speciesIds.length === 0) {
      return rerender(
        noSpeciesSelectedError(
          t('web.catch-not-landed.controller.js.copy.44.1')
        ),
        statusCodes.badRequest
      )
    }

    const { errorList, fieldErrorsBySpecies } = validateSpeciesNotLandedWeights(
      speciesIds,
      speciesOptions,
      speciesWeights
    )

    if (errorList.length > 0) {
      return rerender(
        {
          errorSummary: { titleText: ERROR_SUMMARY_TITLE, errorList },
          fieldErrorsBySpecies
        },
        statusCodes.badRequest
      )
    }

    persistSpeciesNotLanded(request, speciesIds, speciesWeights)

    return h
      .redirect(
        incompleteGearPath(request) ||
          resolveNextPath(request, '/check-answers')
      )
      .code(statusCodes.seeOther)
  }
}

async function notLandedPageData(request) {
  const data = await getSpeciesPageData(request)
  const journeyState = getJourneyState(request)
  const caughtIds = caughtSpeciesIds(request)
  return {
    ...data,
    journeyState,
    speciesOptions: journeyState.selectedGearIds?.length
      ? data.catalogue.filter((species) => caughtIds.includes(species.id))
      : data.speciesOptions
  }
}
