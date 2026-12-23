import Boom from '@hapi/boom'

import { statusCodes } from '#/server/common/constants/status-codes.js'
import {
  INVALID_RECORD_MESSAGE,
  NOT_CONFIGURED_MESSAGE,
  RECORD_STATUSES,
  UNAVAILABLE_MESSAGE,
  artifactFilename,
  buildHeaders,
  catchRecordState,
  errorFromStatus,
  favouritesPath,
  hasSkipperNamed,
  isNonEmptyString,
  isPositiveInteger,
  isSuccessStatus,
  isValidCatchRecordState,
  isValidDraft,
  isValidHistory,
  isValidRecordDetail,
  isValidRecordList,
  isValidSubmissionList,
  recordPath,
  requireFavouriteId,
  requireFavourites,
  requireRecord,
  requireSkippers,
  skipperPayloadSchema,
  skippersPath,
  toBoom,
  trimTrailingSlashes,
  validateArtifact,
  validateLimit
} from './catch-recording-validation.js'
import { tracedCall } from './traced-call.js'

const DEFAULT_TIMEOUT_MS = 5000
const DEFAULT_LIST_LIMIT = 100
const SKIPPER_PROFILE = 'skipper'
const LOG_SERVICE = 'CATCH-RECORDING'
const RECORDS_ROUTE = '/v1/catch-records'
const RECORD_ROUTE = `${RECORDS_ROUTE}/{id}`
const SKIPPERS_ROUTE = '/v1/vessels/{id}/skippers'

function send(config, token, path, options) {
  const init = {
    method: options.method,
    headers: buildHeaders({ ...config, token }, options),
    signal: AbortSignal.timeout(config.timeoutMs),
    redirect: 'error'
  }
  if (options.payload !== undefined) {
    init.body = JSON.stringify(options.payload)
  }
  return tracedCall({
    service: LOG_SERVICE,
    fn: 'send',
    method: options.method,
    path,
    route: options.route,
    call: () =>
      config.fetchFn(`${trimTrailingSlashes(config.serviceUrl)}${path}`, init)
  })
}

async function readResponse(response, { method, binary, vesselProfile }) {
  if (!isSuccessStatus(response.status)) {
    throw errorFromStatus(response.status, vesselProfile)
  }
  const expectedStatus =
    method === 'DELETE' ? statusCodes.noContent : statusCodes.ok
  if (response.status !== expectedStatus) {
    throw Boom.badGateway(
      'Catch Recording Service returned an unexpected response'
    )
  }
  if (response.status === statusCodes.noContent) {
    return null
  }
  if (binary) {
    return {
      body: Buffer.from(await response.arrayBuffer()),
      filename: artifactFilename(response.headers?.get?.('content-disposition'))
    }
  }
  return response.json()
}

function createTransport(config) {
  // A function token is the signed-in user's access token, resolved (and refreshed) per call.
  async function configuredToken() {
    const token =
      typeof config.token === 'function' ? await config.token() : config.token
    if (!config.serviceUrl || !token) {
      throw Boom.serverUnavailable(NOT_CONFIGURED_MESSAGE)
    }
    return token
  }

  async function request(path, options = {}) {
    const requestOptions = {
      ...options,
      method: options.method ?? 'GET',
      binary: options.binary ?? false,
      vesselProfile: options.vesselProfile ?? ''
    }
    if (
      !requestOptions.vesselProfile &&
      requestOptions.method !== 'GET' &&
      !isPositiveInteger(requestOptions.version)
    ) {
      throw Boom.badRequest('A valid catch record version is required')
    }
    const token = await configuredToken()
    try {
      const response = await send(config, token, path, requestOptions)
      return await readResponse(response, requestOptions)
    } catch (error) {
      throw toBoom(error, UNAVAILABLE_MESSAGE)
    }
  }

  async function fetchJson(
    path,
    { expectedStatus, failureMessage, ...options }
  ) {
    const token = await configuredToken()
    try {
      const response = await send(config, token, path, options)
      if (response.status === statusCodes.unauthorized) {
        throw errorFromStatus(response.status)
      }
      if (response.status !== expectedStatus) {
        throw Boom.serverUnavailable(failureMessage)
      }
      return await response.json()
    } catch (error) {
      throw toBoom(error, failureMessage)
    }
  }

  return { request, fetchJson }
}

function favouriteOperations(request, { resource, label, idField, field }) {
  const listPath = (vesselId) => favouritesPath(vesselId, undefined, resource)
  const listRoute = `/v1/vessels/{id}/favourite-${resource}`
  return {
    async list({ vesselId, correlationId }) {
      return requireFavourites(
        await request(listPath(vesselId), {
          route: listRoute,
          correlationId,
          vesselProfile: label
        }),
        vesselId,
        field
      )
    },
    async add({ vesselId, [idField]: id, correlationId, measurements }) {
      requireFavouriteId(id)
      const result = requireFavourites(
        await request(listPath(vesselId), {
          route: listRoute,
          method: 'POST',
          payload: {
            [idField]: id,
            ...(resource === 'gears' &&
              measurements !== undefined && { measurements })
          },
          correlationId,
          vesselProfile: label
        }),
        vesselId,
        field
      )
      if (!result[field].includes(id)) {
        throw Boom.badGateway(
          `Catch Recording Service did not return the added favourite ${label}`
        )
      }
      if (resource === 'gears' && measurements !== undefined) {
        const saved = result.favouriteGearMeasurements[id] || []
        if (
          saved.length !== measurements.length ||
          measurements.some(
            ({ characteristicId, value }) =>
              !saved.some(
                (item) =>
                  item.characteristicId === characteristicId &&
                  item.value === value
              )
          )
        ) {
          throw Boom.badGateway(
            'Catch Recording Service did not return the saved gear measurements'
          )
        }
      }
      return result
    },
    remove({ vesselId, [idField]: id, correlationId }) {
      requireFavouriteId(id)
      return request(favouritesPath(vesselId, id, resource), {
        route: `${listRoute}/{id}`,
        method: 'DELETE',
        correlationId,
        vesselProfile: label
      })
    }
  }
}

function favouriteClientMethods(request) {
  const gears = favouriteOperations(request, {
    resource: 'gears',
    label: 'gear',
    idField: 'gearId',
    field: 'favouriteGearIds'
  })
  const species = favouriteOperations(request, {
    resource: 'species',
    label: 'species',
    idField: 'speciesId',
    field: 'favouriteSpeciesIds'
  })
  const ports = favouriteOperations(request, {
    resource: 'ports',
    label: 'port',
    idField: 'portId',
    field: 'favouritePortIds'
  })
  return {
    listFavouriteGears: gears.list,
    addFavouriteGear: gears.add,
    removeFavouriteGear: gears.remove,
    listFavouriteSpecies: species.list,
    addFavouriteSpecies: species.add,
    removeFavouriteSpecies: species.remove,
    listFavouritePorts: ports.list,
    addFavouritePort: ports.add,
    removeFavouritePort: ports.remove
  }
}

function skipperClientMethods(request) {
  return {
    async listSkippers({ vesselId, correlationId }) {
      return requireSkippers(
        await request(skippersPath(vesselId), {
          route: SKIPPERS_ROUTE,
          correlationId,
          vesselProfile: SKIPPER_PROFILE
        }),
        vesselId
      )
    },
    async addSkipper({ vesselId, skipper, idempotencyKey, correlationId }) {
      const { error, value } = skipperPayloadSchema.validate(skipper)
      if (error) {
        throw Boom.badRequest('Enter valid skipper details')
      }
      const result = requireSkippers(
        await request(skippersPath(vesselId), {
          route: SKIPPERS_ROUTE,
          method: 'POST',
          payload: value,
          idempotencyKey,
          correlationId,
          vesselProfile: SKIPPER_PROFILE
        }),
        vesselId
      )
      if (!hasSkipperNamed(result.skippers, value.name)) {
        throw Boom.badGateway(
          'Catch Recording Service did not return the added skipper'
        )
      }
      return result
    },
    removeSkipper({ vesselId, skipperId, correlationId }) {
      if (!isNonEmptyString(skipperId)) {
        throw Boom.badRequest('A skipper ID is required')
      }
      return request(skippersPath(vesselId, skipperId), {
        route: `${SKIPPERS_ROUTE}/{id}`,
        method: 'DELETE',
        correlationId,
        vesselProfile: SKIPPER_PROFILE
      })
    }
  }
}

function recordMutationMethods(request) {
  async function recordAction(catchRecordId, suffix, options, method) {
    return requireRecord(
      await request(`${recordPath(catchRecordId)}${suffix}`, {
        ...options,
        route: `${RECORD_ROUTE}${suffix}`,
        method
      }),
      catchRecordId
    )
  }

  return {
    saveSection({ catchRecordId, section, data, ...options }) {
      return recordAction(
        catchRecordId,
        '',
        { ...options, payload: { section, data } },
        'PATCH'
      )
    },
    replaceRecord({ catchRecordId, payload, ...options }) {
      return recordAction(catchRecordId, '', { ...options, payload }, 'PUT')
    },
    deleteRecord({ catchRecordId, ...options }) {
      return request(recordPath(catchRecordId), {
        ...options,
        route: RECORD_ROUTE,
        method: 'DELETE'
      })
    },
    submitRecord({ catchRecordId, ...options }) {
      return recordAction(catchRecordId, '/submission', options, 'POST')
    },
    completeRecord({ catchRecordId, ...options }) {
      return recordAction(catchRecordId, '/completion', options, 'POST')
    },
    startEdit({ catchRecordId, amendmentReason, ...options }) {
      return recordAction(
        catchRecordId,
        '/edit-start',
        { ...options, payload: { amendmentReason } },
        'POST'
      )
    }
  }
}

function recordQueryMethods(request) {
  return {
    async listRecords({
      limit = DEFAULT_LIST_LIMIT,
      status,
      correlationId
    } = {}) {
      validateLimit(limit)
      if (status && !RECORD_STATUSES.includes(status)) {
        throw Boom.badRequest('Invalid catch record status')
      }
      const query = new URLSearchParams({ limit: String(limit) })
      if (status) {
        query.set('status', status)
      }
      const body = await request(`${RECORDS_ROUTE}?${query}`, {
        route: RECORDS_ROUTE,
        correlationId
      })
      if (!isValidRecordList(body)) {
        throw Boom.badGateway(
          'Catch Recording Service returned an invalid record list'
        )
      }
      return body
    },
    async getRecord({ catchRecordId, correlationId }) {
      const body = requireRecord(
        await request(recordPath(catchRecordId), {
          route: RECORD_ROUTE,
          correlationId
        }),
        catchRecordId
      )
      if (!isValidRecordDetail(body)) {
        throw Boom.badGateway(INVALID_RECORD_MESSAGE)
      }
      return body
    }
  }
}

function submissionMethods(request) {
  return {
    async getHistory({
      catchRecordId,
      limit = DEFAULT_LIST_LIMIT,
      correlationId
    }) {
      validateLimit(limit)
      const body = await request(
        `${recordPath(catchRecordId)}/history?limit=${limit}`,
        { route: `${RECORD_ROUTE}/history`, correlationId }
      )
      if (!isValidHistory(body, catchRecordId)) {
        throw Boom.badGateway(
          'Catch Recording Service returned invalid history'
        )
      }
      return body
    },
    async listSubmissions({ catchRecordId, correlationId }) {
      const body = await request(`${recordPath(catchRecordId)}/submissions`, {
        route: `${RECORD_ROUTE}/submissions`,
        correlationId
      })
      if (!isValidSubmissionList(body, catchRecordId)) {
        throw Boom.badGateway(
          'Catch Recording Service returned invalid submissions'
        )
      }
      return body
    },
    downloadArtifact({
      catchRecordId,
      submissionNumber,
      artifactType,
      correlationId
    }) {
      validateArtifact(submissionNumber, artifactType)
      return request(
        `${recordPath(catchRecordId)}/submissions/${submissionNumber}/${artifactType}`,
        {
          route: `${RECORD_ROUTE}/submissions/{id}/{id}`,
          correlationId,
          binary: true
        }
      )
    }
  }
}

function draftMethods(fetchJson) {
  return {
    async getCatchRecord({ catchRecordId, correlationId }) {
      const body = await fetchJson(
        `${RECORDS_ROUTE}/${encodeURIComponent(catchRecordId)}`,
        {
          route: RECORD_ROUTE,
          method: 'GET',
          correlationId,
          expectedStatus: statusCodes.ok,
          failureMessage: 'Catch record could not be retrieved'
        }
      )
      if (!isValidCatchRecordState(body, catchRecordId)) {
        throw Boom.badGateway(INVALID_RECORD_MESSAGE)
      }
      return catchRecordState(body)
    },
    async createDraft({ vesselId, idempotencyKey, correlationId }) {
      const body = await fetchJson(RECORDS_ROUTE, {
        route: RECORDS_ROUTE,
        method: 'POST',
        payload: { vesselId },
        idempotencyKey,
        correlationId,
        expectedStatus: statusCodes.created,
        failureMessage: 'Catch record could not be created'
      })
      if (!isValidDraft(body)) {
        throw Boom.badGateway(
          'Catch Recording Service returned an invalid draft'
        )
      }
      return {
        id: body.id,
        catchRecordReference: body.catchRecordReference,
        version: body.version
      }
    }
  }
}

export function createCatchRecordingClient({
  serviceUrl,
  token,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  tracingHeader = 'x-cdp-request-id',
  fetchFn = (...args) => globalThis.fetch(...args)
}) {
  const { request, fetchJson } = createTransport({
    serviceUrl,
    token,
    timeoutMs,
    tracingHeader,
    fetchFn
  })
  return {
    ...favouriteClientMethods(request),
    ...skipperClientMethods(request),
    ...recordQueryMethods(request),
    ...recordMutationMethods(request),
    ...submissionMethods(request),
    ...draftMethods(fetchJson)
  }
}
