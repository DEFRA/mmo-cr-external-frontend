import { t } from '#/server/common/helpers/i18n/translator.js'

import Joi from 'joi'
import Boom from '@hapi/boom'

import { getData } from '#/server/common/data/get-data.js'
import { setAmendmentState } from '#/server/common/helpers/journey/amendment.js'
import { formatDate } from '#/config/nunjucks/filters/format-date.js'
import { statusCodes } from '#/server/common/constants/status-codes.js'
import { liveCatchRecords } from '#/server/common/helpers/journey/catch-record-service.js'
import {
  reasonContext,
  startAmendment
} from '../edit-catch-record-review/live-amendment.js'

const templatePath = 'edit-catch-record-reason/index'
// Mirrors the Catch Recording API edit-start `amendmentReason` contract.
const EDIT_REASON_MAX_LENGTH = 200
const EDIT_REASON_PATTERN = /^[A-Za-z0-9 ]+$/
const defaultPageTitle = () =>
  t('web.edit-catch-record-reason.controller.js.copy.18.1')
const lateRecordPageTitle = () =>
  t('web.edit-catch-record-reason.controller.js.copy.19.1')

function editReasonErrorText(error) {
  const type = error?.details?.find(
    (detail) => detail.path?.[0] === 'editReason'
  )?.type
  if (type === 'string.max') {
    return t('editReason.error.maxLength', { max: EDIT_REASON_MAX_LENGTH })
  }
  if (type === 'string.pattern.base') {
    return t('editReason.error.invalidCharacters')
  }
  return t('web.edit-catch-record-reason.controller.js.copy.110.1')
}

const REASON_REJECTED_STATUSES = new Set([
  statusCodes.badRequest,
  statusCodes.unprocessableEntity
])
const RETRYABLE_STATUSES = new Set([
  statusCodes.conflict,
  statusCodes.preconditionFailed
])

function submitErrorDetails(error) {
  if (!Boom.isBoom(error)) {
    return null
  }
  const status = error.output.statusCode
  if (REASON_REJECTED_STATUSES.has(status)) {
    return { status, text: t('editReason.error.notSaved'), field: true }
  }
  if (RETRYABLE_STATUSES.has(status)) {
    const text = error.data?.catchRecordError
      ? error.message
      : t(`catchRecord.error.save.${status}`)
    return { status, text, field: false }
  }
  if (status >= statusCodes.internalServerError) {
    return { status, text: t('catchRecord.error.unavailable'), field: false }
  }
  return null
}

// Keeps the user on the reason form with an error summary when the Catch
// Recording API rejects edit-start, instead of replacing it with an error page.
async function renderSubmitError(request, h, error) {
  const details = submitErrorDetails(error)
  if (!details) {
    throw error
  }
  let context
  try {
    context = await reasonContext(request, {
      values: request.payload,
      errorSummary: {
        titleText: t('common.errorSummary.title'),
        errorList: [
          details.field
            ? { text: details.text, href: '#editReason' }
            : { text: details.text }
        ]
      },
      fieldErrors: details.field ? { editReason: details.text } : {}
    })
  } catch {
    throw error
  }
  return h.view(templatePath, context).code(details.status)
}

function findRecord(recordId) {
  const record = getData('allRecords').find(
    (item) => item.recordId === recordId
  )

  if (!record) {
    throw Boom.notFound()
  }

  return record
}

function viewContext(recordId, overrides = {}) {
  const record = findRecord(recordId)
  const details = record.details || getData('catchRecordDetails')
  const isLateRecord = record.recordId === 'late-1'
  const pageTitle = isLateRecord ? lateRecordPageTitle() : defaultPageTitle()

  return {
    pageTitle,
    heading: pageTitle,
    reference: details.reference,
    notification: isLateRecord
      ? undefined
      : {
          titleText: t('common.important'),
          text: t('editReason.notification', {
            date: formatDate(details.returnDate, 'd MMMM yyyy')
          })
        },
    backLink: {
      href: `/records/${recordId}`,
      text: t('header.back')
    },
    ...overrides
  }
}

export const editCatchRecordReasonController = {
  options: {
    validate: {
      params: Joi.object({
        recordId: Joi.string().required()
      })
    }
  },
  async handler(request, h) {
    if (liveCatchRecords()) {
      return h.view(templatePath, await reasonContext(request))
    }
    const { recordId } = request.params
    findRecord(recordId)

    return h.view(templatePath, viewContext(recordId))
  }
}

export const editCatchRecordReasonSubmitController = {
  options: {
    validate: {
      params: Joi.object({
        recordId: Joi.string().required()
      }),
      payload: Joi.object({
        editReason: Joi.string()
          .trim()
          .min(1)
          .max(EDIT_REASON_MAX_LENGTH)
          .pattern(EDIT_REASON_PATTERN)
          .required(),
        reasonKey: Joi.string().uuid().optional()
      }),
      async failAction(request, h, error) {
        const errorText = editReasonErrorText(error)
        if (liveCatchRecords()) {
          return h
            .view(
              templatePath,
              await reasonContext(request, {
                values: request.payload,
                errorSummary: {
                  titleText: t('common.errorSummary.title'),
                  errorList: [{ text: errorText, href: '#editReason' }]
                },
                fieldErrors: { editReason: errorText }
              })
            )
            .code(statusCodes.badRequest)
            .takeover()
        }
        const { recordId } = request.params
        findRecord(recordId)

        return h
          .view(
            templatePath,
            viewContext(recordId, {
              errorSummary: {
                titleText: t('common.errorSummary.title'),
                errorList: [{ text: errorText, href: '#editReason' }]
              },
              fieldErrors: { editReason: errorText },
              values: request.payload
            })
          )
          .code(statusCodes.badRequest)
          .takeover()
      }
    }
  },
  async handler(request, h) {
    if (liveCatchRecords()) {
      try {
        return await startAmendment(request, h)
      } catch (error) {
        return renderSubmitError(request, h, error)
      }
    }
    const { recordId } = request.params

    findRecord(recordId)
    // The design never displays the reason back to the user, so only a
    // boolean flag is retained in session — not the free-text reason itself.
    setAmendmentState(request, { recordId, reasonProvided: true })

    return h
      .redirect(`/records/${recordId}/edit-review`)
      .code(statusCodes.seeOther)
  }
}
