// @ts-nocheck
import { t } from '#/server/common/helpers/i18n/translator.js'

import Joi from 'joi'

import {
  catchRecordCaption,
  backForDeparturePort,
  getJourneyState,
  setJourneyState,
  resolveNextPath
} from '#/server/common/helpers/journey/navigation.js'
import {
  findPortByCode,
  getPortCatalogue,
  getPortItem,
  rememberPortName
} from '#/server/common/helpers/ports/ports-list.js'
import { statusCodes } from '#/server/common/constants/status-codes.js'
import { liveCatchRecords } from '#/server/common/helpers/journey/catch-record-service.js'
import { portSelectionPath } from '#/server/common/helpers/journey/favourite-ports.js'

const departurePortPath = '/departure-port'

async function resolvePort(request) {
  const code = request.query.port
  if (!code) {
    return undefined
  }
  if (liveCatchRecords()) {
    const state = getJourneyState(request)
    if (
      !state.catchRecordId ||
      state.departurePort !== code ||
      state.returnPort !== code
    ) {
      return undefined
    }
  }
  const ports = await getPortCatalogue()
  const port = findPortByCode(code, ports)
  return port ? getPortItem(port.id) : undefined
}

function heading(portName) {
  return t('confirmSamePort.title', { port: portName })
}

function viewContext(request, port, overrides = {}) {
  return {
    pageTitle: heading(port.name),
    heading: heading(port.name),
    caption: catchRecordCaption(request),
    backLink: {
      href: backForDeparturePort(request),
      text: t('header.back')
    },
    formAction: portSelectionPath(
      request,
      `/confirm-same-port?port=${encodeURIComponent(port.code)}`
    ),
    ...overrides
  }
}

export const confirmSamePortController = {
  async handler(request, h) {
    const port = await resolvePort(request)
    if (!port) {
      return h
        .redirect(portSelectionPath(request, departurePortPath))
        .code(statusCodes.seeOther)
    }

    return h.view('confirm-same-port/index', viewContext(request, port))
  }
}

export const confirmSamePortSubmitController = {
  options: {
    validate: {
      payload: Joi.object({
        confirmSamePort: Joi.string().valid('yes', 'no').required()
      }),
      async failAction(request, h) {
        const port = await resolvePort(request)
        if (!port) {
          return h
            .redirect(portSelectionPath(request, departurePortPath))
            .code(statusCodes.seeOther)
            .takeover()
        }

        const errorText = t('confirmSamePort.error', { port: port.name })

        return h
          .view(
            'confirm-same-port/index',
            viewContext(request, port, {
              errorSummary: {
                titleText: t('common.errorSummary.title'),
                errorList: [{ text: errorText, href: '#confirmSamePort' }]
              },
              fieldErrors: { confirmSamePort: errorText }
            })
          )
          .code(statusCodes.badRequest)
          .takeover()
      }
    }
  },
  async handler(request, h) {
    const port = await resolvePort(request)
    if (!port) {
      return h
        .redirect(portSelectionPath(request, departurePortPath))
        .code(statusCodes.seeOther)
    }

    if (request.payload.confirmSamePort === 'yes') {
      rememberPortName(request, port)
      setJourneyState(request, {
        departurePort: port.code,
        returnPort: port.code
      })

      return h
        .redirect(resolveNextPath(request, '/gear-selection'))
        .code(statusCodes.seeOther)
    }

    setJourneyState(request, { portSelectionStarted: true })
    return h
      .redirect(portSelectionPath(request, departurePortPath))
      .code(statusCodes.seeOther)
  }
}
