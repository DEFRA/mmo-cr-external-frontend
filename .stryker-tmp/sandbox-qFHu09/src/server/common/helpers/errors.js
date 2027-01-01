// @ts-nocheck
import { statusCodes } from '../constants/status-codes.js'
import { config } from '#/config/config.js'
import { t } from '#/server/common/helpers/i18n/translator.js'
import {
  formatLogMessage,
  toSafeError
} from '#/server/common/helpers/logging/trace-log.js'

const LOG_JOURNEY = 'REQUEST-HANDLING'
const LOG_ENTITY = 'ERROR-PAGE'

function statusCodeMessage(statusCode) {
  switch (statusCode) {
    case statusCodes.notFound:
      return t('errors.notFound')
    case statusCodes.forbidden:
      return t('errors.forbidden')
    case statusCodes.unauthorized:
      return t('errors.unauthorised')
    case statusCodes.badRequest:
      return t('errors.badRequest')
    default:
      return t('errors.generic')
  }
}

// The route template (e.g. /records/{id}), never the raw request path, so ids stay out of the logs.
const routeTemplate = (request) => request.route?.path

export function catchAll(request, h) {
  const { response } = request

  if (!('isBoom' in response)) {
    return h.continue
  }

  const statusCode = response.output.statusCode
  const errorMessage = response.data?.catchRecordError
    ? response.message
    : statusCodeMessage(statusCode)

  const serverError = statusCode >= statusCodes.internalServerError
  const diagnosticClientError =
    statusCode >= statusCodes.badRequest &&
    statusCode < statusCodes.internalServerError &&
    ['dev', 'test'].includes(config.get('catchRecording.environment'))

  if (serverError || diagnosticClientError) {
    const level = serverError ? 'error' : 'warn'
    // Structured fields (err, method, path, statusCode) are kept for diagnostics; the message is the traceable format.
    request.logger[level](
      {
        err: toSafeError(response),
        method: request.method,
        path: routeTemplate(request),
        statusCode
      },
      formatLogMessage({
        journey: LOG_JOURNEY,
        entity: LOG_ENTITY,
        fn: 'catchAll',
        message: serverError ? 'FAILURE' : 'REJECTED',
        data: { method: request.method, statusCode }
      })
    )
  }

  return h
    .view('error/index', {
      pageTitle: errorMessage,
      heading: statusCode,
      message: errorMessage
    })
    .code(statusCode)
}
