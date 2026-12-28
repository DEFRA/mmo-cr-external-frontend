import { config } from '#/config/config.js'
import {
  isSessionExpired,
  isSignedIn,
  signOut
} from '#/server/common/helpers/auth/session.js'
import { logInfo, logWarn } from '#/server/common/helpers/logging/trace-log.js'
import { statusCodes } from '#/server/common/constants/status-codes.js'

const LOG_JOURNEY = 'SESSION'
const LOG_ENTITY = 'AUTH-GUARD'

export const SIGN_IN_ERROR_FLASH_KEY = 'signInError'
const SESSION_EXPIRED_KEY = 'signIn.error.sessionExpired'

const PUBLIC_PATHS = new Set([
  '/',
  '/cookies',
  '/privacy-notice',
  '/health',
  '/favicon.ico',
  '/sign-in',
  '/sign-in/code',
  '/sign-in/code/resend',
  '/auth/callback',
  '/sign-out',
  '/signed-out',
  '/forgotten-password',
  '/forgotten-password/code',
  '/forgotten-password/code/resend',
  '/forgotten-password/new-password',
  '/forgotten-password/complete'
])

function isPublicPath(path) {
  return (
    PUBLIC_PATHS.has(path) || path.startsWith(`${config.get('assetPath')}/`)
  )
}

/**
 * Every route except the public allowlist requires a signed-in session no
 * older than the session lifetime.
 */
export const authGuard = {
  plugin: {
    name: 'auth-guard',
    register(server) {
      server.ext('onPreHandler', (request, h) => {
        if (isPublicPath(request.path)) {
          return h.continue
        }

        if (isSignedIn(request)) {
          if (!isSessionExpired(request, config.get('session.cache.ttl'))) {
            return h.continue
          }
          signOut(request)
          request.yar.flash(SIGN_IN_ERROR_FLASH_KEY, {
            translationKey: SESSION_EXPIRED_KEY
          })
          logInfo({
            journey: LOG_JOURNEY,
            entity: LOG_ENTITY,
            fn: 'onPreHandler',
            message: 'SESSION-EXPIRED',
            logger: request.logger
          })
        }

        return h.redirect('/sign-in').code(statusCodes.found).takeover()
      })

      // Backend rejected (or we lack) the user's token; runs before yar so the sign-out is saved.
      server.ext(
        'onPreResponse',
        (request, h) => {
          const { response } = request
          if (
            !response.isBoom ||
            response.output.statusCode !== statusCodes.unauthorized
          ) {
            return h.continue
          }

          logWarn({
            journey: LOG_JOURNEY,
            entity: LOG_ENTITY,
            fn: 'onPreResponse',
            message: 'BACKEND-UNAUTHORISED',
            data: { statusCode: statusCodes.unauthorized },
            logger: request.logger
          })
          signOut(request)
          request.yar.flash(SIGN_IN_ERROR_FLASH_KEY, {
            translationKey: SESSION_EXPIRED_KEY
          })
          // No takeover: yar's onPreResponse must still run to save the sign-out.
          return h.redirect('/sign-in').code(statusCodes.found)
        },
        { before: ['@hapi/yar'] }
      )
    }
  }
}
