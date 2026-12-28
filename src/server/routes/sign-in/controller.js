import { t } from '#/server/common/helpers/i18n/translator.js'

import { signIn } from '#/server/common/helpers/auth/session.js'
import {
  completeBrowserSignIn,
  createBrowserSignInUrl,
  discardPendingSignIn,
  getPendingSignIn,
  isBrowserFallbackEnabled,
  resendSignInCode,
  signInFailure,
  signInWithPassword,
  storeApiTokens,
  submitSignInCode
} from '#/server/common/helpers/auth/entra.js'
import {
  clearFailedSignIns,
  isSignInLocked,
  recordFailedSignIn
} from '#/server/common/helpers/auth/sign-in-throttle.js'
import { SIGN_IN_ERROR_FLASH_KEY } from '#/server/plugins/auth-guard.js'
import { statusCodes } from '#/server/common/constants/status-codes.js'
import { logError, logWarn } from '#/server/common/helpers/logging/trace-log.js'

const LOG_JOURNEY = 'SIGN-IN'
const LOG_ENTITY = 'ENTRA-SIGN-IN'

const CODE_PATH = '/sign-in/code'
const MAX_EMAIL_LENGTH = 254
const MAX_PASSWORD_LENGTH = 256
const MAX_CODE_LENGTH = 16
const INVALID_CODE_KEY = 'signIn.error.invalidCode'

const failureMessageKeys = {
  [signInFailure.invalidCredentials]: 'signIn.error.invalidCredentials',
  [signInFailure.invalidCode]: INVALID_CODE_KEY,
  [signInFailure.tooManyCodeAttempts]: 'signIn.error.tooManyCodeAttempts',
  [signInFailure.expired]: 'signIn.error.expired',
  [signInFailure.cancelled]: 'signIn.error.cancelled',
  [signInFailure.browserRequired]: 'signIn.error.unsupported',
  [signInFailure.unsupported]: 'signIn.error.unsupported'
}

function failureMessageKey(reason) {
  return failureMessageKeys[reason] ?? 'signIn.error.unavailable'
}

function errorViewModel(fieldErrors, summaryError) {
  const errorList = [
    ...Object.entries(fieldErrors).map(([field, text]) => ({
      text,
      href: `#${field}`
    })),
    ...(summaryError ? [{ text: summaryError }] : [])
  ]

  return {
    fieldErrors,
    errorSummary: errorList.length
      ? { titleText: t('common.errorSummary.title'), errorList }
      : null
  }
}

function signInView(request, h, { fieldErrors = {}, error, email } = {}) {
  let summaryError = error
  if (summaryError == null) {
    const flash = request.yar.flash(SIGN_IN_ERROR_FLASH_KEY).at(-1)
    summaryError = flash?.translationKey ? t(flash.translationKey) : flash
  }

  return h.view('sign-in/index', {
    pageTitle: t('signIn.button'),
    heading: t('signIn.button'),
    backLink: {
      href: '/',
      text: t('header.back')
    },
    email,
    ...errorViewModel(fieldErrors, summaryError)
  })
}

function codeView(request, h, { fieldErrors = {}, notice } = {}) {
  const pending = getPendingSignIn(request)

  return h.view('sign-in/code', {
    pageTitle: t('signIn.code.title'),
    heading: t('signIn.code.title'),
    backLink: {
      href: '/sign-in',
      text: t('header.back')
    },
    sentTo: pending?.sentTo,
    codeLength: pending?.codeLength,
    notice,
    ...errorViewModel(fieldErrors)
  })
}

// Only reason codes are logged (never the OIDC error query value): Entra error text and cause messages can embed addresses or hosts.
function logFailure(request, error, fn) {
  const entry = {
    journey: LOG_JOURNEY,
    entity: LOG_ENTITY,
    fn,
    message: 'FAILURE',
    data: {
      reason: error?.reason,
      subError: error?.subError,
      causeCode: error?.causeCode
    },
    logger: request.logger
  }

  if (error?.reason === signInFailure.unavailable) {
    logError({
      ...entry,
      error
    })
  } else {
    logWarn(entry)
  }
}

function completeSignIn(request, h, { account, apiTokens }, method) {
  signIn(request, account, method)
  storeApiTokens(request, apiTokens)
  return h.redirect('/records').code(statusCodes.seeOther)
}

function redirectToSignIn(request, h, reason) {
  request.yar.flash(SIGN_IN_ERROR_FLASH_KEY, {
    translationKey: failureMessageKey(reason)
  })
  return h.redirect('/sign-in').code(statusCodes.seeOther)
}

// The callback URL carries a one-time authorization code, so it must not be cached or leaked via Referer.
function noStore(response) {
  return response
    .header('Cache-Control', 'no-store')
    .header('Referrer-Policy', 'no-referrer')
}

function toBrowserFallback(request, h, email) {
  if (!isBrowserFallbackEnabled()) {
    return null
  }
  return h
    .redirect(createBrowserSignInUrl(request, email))
    .code(statusCodes.seeOther)
}

export const signInController = {
  handler(request, h) {
    return signInView(request, h)
  }
}

function signInInputProblem(email, password) {
  const fieldErrors = {
    ...(!email && { email: t('signIn.error.email.empty') }),
    ...(!password && { password: t('signIn.error.password.empty') })
  }

  if (Object.keys(fieldErrors).length) {
    return { fieldErrors }
  }

  if (
    email.length > MAX_EMAIL_LENGTH ||
    password.length > MAX_PASSWORD_LENGTH
  ) {
    return { error: t('signIn.error.invalidCredentials') }
  }

  return null
}

async function signInFailureResponse(request, h, error, email) {
  logFailure(request, error, 'signInFailureResponse')

  if (error?.reason === signInFailure.browserRequired) {
    const fallback = toBrowserFallback(request, h, email)
    if (fallback) {
      return fallback
    }
  }

  if (error?.reason === signInFailure.invalidCredentials) {
    await recordFailedSignIn(request, email)
  }

  const unavailable = error?.reason === signInFailure.unavailable
  return signInView(request, h, {
    error: t(failureMessageKey(error?.reason)),
    email
  }).code(unavailable ? statusCodes.serviceUnavailable : statusCodes.badRequest)
}

export const signInSubmitController = {
  async handler(request, h) {
    const email = String(request.payload?.email ?? '').trim()
    const password = String(request.payload?.password ?? '')
    const inputProblem = signInInputProblem(email, password)

    if (inputProblem) {
      return signInView(request, h, { ...inputProblem, email }).code(
        statusCodes.badRequest
      )
    }

    if (await isSignInLocked(request, email)) {
      logWarn({
        journey: LOG_JOURNEY,
        entity: LOG_ENTITY,
        fn: 'signInSubmitController',
        message: 'LOCKED-OUT',
        logger: request.logger
      })
      return signInView(request, h, {
        error: t('signIn.error.locked'),
        email
      }).code(statusCodes.tooManyRequests)
    }

    try {
      const result = await signInWithPassword(request, email, password)
      await clearFailedSignIns(request, email)

      if (result.codeRequired) {
        return h.redirect(CODE_PATH).code(statusCodes.seeOther)
      }

      return completeSignIn(request, h, result, 'native')
    } catch (error) {
      return signInFailureResponse(request, h, error, email)
    }
  }
}

export const signInCodeController = {
  handler(request, h) {
    if (!getPendingSignIn(request)) {
      return h.redirect('/sign-in').code(statusCodes.seeOther)
    }

    return codeView(request, h)
  }
}

export const signInCodeSubmitController = {
  async handler(request, h) {
    if (!getPendingSignIn(request)) {
      return h.redirect('/sign-in').code(statusCodes.seeOther)
    }

    const code = String(request.payload?.code ?? '').replace(/\s+/g, '')

    if (!code || code.length > MAX_CODE_LENGTH) {
      return codeView(request, h, {
        fieldErrors: {
          code: t(code ? INVALID_CODE_KEY : 'signIn.error.code.empty')
        }
      }).code(statusCodes.badRequest)
    }

    const { email } = getPendingSignIn(request)

    try {
      const result = await submitSignInCode(request, code)
      return completeSignIn(request, h, result, 'native')
    } catch (error) {
      logFailure(request, error, 'signInCodeSubmitController')

      if (error?.reason === signInFailure.invalidCode) {
        return codeView(request, h, {
          fieldErrors: { code: t(INVALID_CODE_KEY) }
        }).code(statusCodes.badRequest)
      }

      if (error?.reason === signInFailure.browserRequired) {
        const fallback = toBrowserFallback(request, h, email)
        if (fallback) {
          return fallback
        }
      }

      discardPendingSignIn(request)
      return redirectToSignIn(request, h, error?.reason)
    }
  }
}

export const signInCodeResendController = {
  async handler(request, h) {
    if (!getPendingSignIn(request)) {
      return h.redirect('/sign-in').code(statusCodes.seeOther)
    }

    try {
      await resendSignInCode(request)
      return codeView(request, h, {
        notice: t('forgottenPassword.code.resent')
      })
    } catch (error) {
      logFailure(request, error, 'signInCodeResendController')
      return redirectToSignIn(request, h, error?.reason)
    }
  }
}

export const authCallbackController = {
  async handler(request, h) {
    if (!isBrowserFallbackEnabled()) {
      return h.redirect('/sign-in').code(statusCodes.seeOther)
    }

    try {
      const result = await completeBrowserSignIn(request, request.query)
      return noStore(completeSignIn(request, h, result, 'browser'))
    } catch (error) {
      logFailure(request, error, 'authCallbackController')
      return noStore(redirectToSignIn(request, h, error?.reason))
    }
  }
}
