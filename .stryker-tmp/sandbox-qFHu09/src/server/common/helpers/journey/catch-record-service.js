// @ts-nocheck
import Boom from '@hapi/boom'
import { getTraceId } from '@defra/hapi-tracing'
import { config } from '#/config/config.js'
import { createCatchRecordingClient } from '#/server/common/clients/catch-recording.js'
import { getAccessToken } from '#/server/common/helpers/auth/entra.js'

export function liveCatchRecords() {
  return config.get('catchRecording.enabled')
}

function userAccessToken(request) {
  return async () => {
    const token = await getAccessToken(request)
    if (!token) {
      throw Boom.unauthorized('No backend access token in the session')
    }
    return token
  }
}

export function catchRecordService(request) {
  const client = createCatchRecordingClient({
    serviceUrl: config.get('catchRecording.serviceUrl'),
    token: userAccessToken(request),
    timeoutMs: config.get('catchRecording.timeoutMs'),
    tracingHeader: config.get('tracing.header')
  })
  return { client, correlationId: getTraceId() }
}
