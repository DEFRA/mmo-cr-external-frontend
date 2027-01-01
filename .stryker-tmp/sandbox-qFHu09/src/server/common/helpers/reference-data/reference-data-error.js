// @ts-nocheck
import Boom from '@hapi/boom'

import { statusCodes } from '#/server/common/constants/status-codes.js'

/**
 * Maps a Reference Data client failure to the response error. A missing or rejected user
 * token becomes 401 so the auth guard signs the user out; anything else is unavailable.
 */
export function referenceDataError(error, unavailableMessage) {
  if (error?.statusCode === statusCodes.unauthorized) {
    return Boom.unauthorized('Reference data access was not authorised')
  }
  return Boom.serverUnavailable(unavailableMessage)
}
