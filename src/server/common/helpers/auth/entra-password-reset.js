import { passwordResetBase } from './entra-config.js'
import { post, signInFailure } from './entra-client.js'
import { logInfo, logWarn } from '#/server/common/helpers/logging/trace-log.js'

const LOG_JOURNEY = 'ACCOUNT-RECOVERY'
const LOG_ENTITY = 'ENTRA-RESET'
const SUCCESS = 'SUCCESS'
const POLL_COMPLETION = 'pollUntilComplete'

// CDP masks the word "password" and the text after it, so reason codes are logged as "credential".
export const cdpSafeReason = (reason) =>
  reason?.replaceAll('password', 'credential')

const trace = (log, fn, message, data, logger) =>
  log({
    journey: LOG_JOURNEY,
    entity: LOG_ENTITY,
    fn,
    message,
    data,
    logger
  })

const PENDING_RESET_SESSION_KEY = 'entraPendingPasswordReset'
const CHALLENGE_TYPES = 'oob redirect'
const MAX_CODE_ATTEMPTS = 5
const RESET_MAX_AGE_MS = 10 * 60 * 1000
const MAX_POLLS = 10
const MAX_POLL_INTERVAL_MS = 2000
const MS_PER_SECOND = 1000

/** Outcomes the reset screens react to; every other failure is `unavailable`. */
export const passwordResetFailure = {
  invalidCode: 'invalid_code',
  codeAlreadyUsed: 'code_already_used',
  tooManyCodeAttempts: 'too_many_code_attempts',
  expired: 'expired',
  passwordTooShort: 'password_too_short',
  passwordTooLong: 'password_too_long',
  passwordTooWeak: 'password_too_weak',
  passwordRecentlyUsed: 'password_recently_used',
  passwordBanned: 'password_banned',
  passwordInvalid: 'password_is_invalid',
  passwordNotSaved: 'password_not_saved',
  notConfirmed: 'not_confirmed',
  unavailable: 'unavailable'
}

const PASSWORD_SUBERRORS = new Map([
  ['password_too_short', passwordResetFailure.passwordTooShort],
  ['password_too_long', passwordResetFailure.passwordTooLong],
  ['password_too_weak', passwordResetFailure.passwordTooWeak],
  ['password_is_invalid', passwordResetFailure.passwordInvalid],
  ['password_recently_used', passwordResetFailure.passwordRecentlyUsed],
  ['password_banned', passwordResetFailure.passwordBanned]
])

export class PasswordResetError extends Error {
  constructor(reason, cause) {
    super(`Password reset failed: ${reason}`)
    this.name = 'PasswordResetError'
    this.reason = reason
    this.errorCode = cause?.errorCode
    this.subError = cause?.subError
    this.causeCode = cause?.causeCode
    this.causeMessage = cause?.causeMessage
    this.causeChain = cause?.causeChain
    this.continuationToken = cause?.continuationToken
  }
}

function resetPost(path, fields) {
  return post(path, fields, {
    base: passwordResetBase(),
    stepPrefix: 'resetpassword:'
  })
}

function toResetError(error) {
  if (error instanceof PasswordResetError) {
    return error
  }
  if (error?.reason === signInFailure.invalidCode) {
    return new PasswordResetError(passwordResetFailure.invalidCode, error)
  }
  if (error?.reason === signInFailure.expired) {
    return new PasswordResetError(passwordResetFailure.expired, error)
  }
  const passwordReason = PASSWORD_SUBERRORS.get(error?.subError)
  return new PasswordResetError(
    passwordReason ?? passwordResetFailure.unavailable,
    error
  )
}

export function getPendingPasswordReset(request) {
  const pending = request.yar.get(PENDING_RESET_SESSION_KEY)
  if (!pending) {
    return null
  }
  if (Date.now() - pending.createdAt > RESET_MAX_AGE_MS) {
    discardPendingPasswordReset(request)
    return null
  }
  return pending
}

export function discardPendingPasswordReset(request) {
  request.yar.clear(PENDING_RESET_SESSION_KEY)
}

function requirePending(request) {
  const pending = getPendingPasswordReset(request)
  if (!pending) {
    throw new PasswordResetError(passwordResetFailure.expired)
  }
  return pending
}

function savePending(request, pending) {
  request.yar.set(PENDING_RESET_SESSION_KEY, pending)
  return pending
}

function storeChallenge(request, challenge, email) {
  return savePending(request, {
    email,
    continuationToken: challenge.continuation_token,
    codeLength: challenge.code_length ?? null,
    attempts: 0,
    verified: false,
    createdAt: Date.now()
  })
}

async function sendCode(continuationToken) {
  const challenge = await resetPost('challenge', {
    continuation_token: continuationToken,
    challenge_type: CHALLENGE_TYPES
  })
  if (challenge.challenge_type !== 'oob') {
    throw new PasswordResetError(passwordResetFailure.unavailable)
  }
  return challenge
}

/** Starts an Entra reset and emails a code; an unknown address gets no code. */
async function requestCode(email) {
  try {
    const started = await resetPost('start', {
      username: email,
      challenge_type: CHALLENGE_TYPES
    })
    return await sendCode(started.continuation_token)
  } catch (error) {
    if (error?.errorCode === 'user_not_found') {
      return { continuation_token: null }
    }
    throw toResetError(error)
  }
}

/**
 * Starts a reset and emails a code. An unknown address is handled exactly like
 * a known one, so the journey never reveals which accounts exist.
 */
export async function startPasswordReset(request, email) {
  discardPendingPasswordReset(request)
  const pending = storeChallenge(request, await requestCode(email), email)
  trace(logInfo, 'startAccountReset', SUCCESS, undefined, request.logger)
  return pending
}

/**
 * Emails a new code by starting a fresh Entra reset. Calling `challenge` again
 * on the current token sends a new code but Entra leaves the previous code
 * valid, so only the newest reset's continuation token is kept.
 */
export async function resendPasswordResetCode(request) {
  const pending = requirePending(request)
  if (!pending.continuationToken) {
    return savePending(request, { ...pending, attempts: 0 })
  }

  try {
    return storeChallenge(
      request,
      await requestCode(pending.email),
      pending.email
    )
  } catch (error) {
    discardPendingPasswordReset(request)
    throw toResetError(error)
  }
}

function recordWrongCode(request, pending) {
  const attempts = pending.attempts + 1
  if (attempts >= MAX_CODE_ATTEMPTS) {
    discardPendingPasswordReset(request)
    throw new PasswordResetError(passwordResetFailure.tooManyCodeAttempts)
  }
  savePending(request, { ...pending, attempts })
  throw new PasswordResetError(passwordResetFailure.invalidCode)
}

/**
 * Checks the emailed code; on success the user may choose a new password.
 * An expired code keeps the reset so the user can request a new code.
 */
export async function verifyPasswordResetCode(request, code) {
  const pending = requirePending(request)

  // Entra has already accepted this reset's code, so it cannot be used again.
  if (pending.verified) {
    throw new PasswordResetError(passwordResetFailure.codeAlreadyUsed)
  }

  // No Entra reset exists for an unknown address, so every code is wrong.
  if (!pending.continuationToken) {
    return recordWrongCode(request, pending)
  }

  try {
    const verified = await resetPost('continue', {
      continuation_token: pending.continuationToken,
      grant_type: 'oob',
      oob: code
    })
    const saved = savePending(request, {
      ...pending,
      continuationToken: verified.continuation_token,
      verified: true
    })
    trace(logInfo, 'verifyResetCode', SUCCESS, undefined, request.logger)
    return saved
  } catch (error) {
    const resetError = toResetError(error)
    if (resetError.reason === passwordResetFailure.invalidCode) {
      return recordWrongCode(request, pending)
    }
    if (resetError.reason !== passwordResetFailure.expired) {
      discardPendingPasswordReset(request)
    }
    throw resetError
  }
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function pollUntilComplete(continuationToken, intervalMs, remaining) {
  const attempt = MAX_POLLS - remaining + 1
  if (remaining === 0) {
    trace(logWarn, POLL_COMPLETION, 'POLL-TIMEOUT', { polls: MAX_POLLS })
    throw new PasswordResetError(passwordResetFailure.notConfirmed, {
      errorCode: 'poll_timeout'
    })
  }

  const result = await resetPost('poll_completion', {
    continuation_token: continuationToken
  })
  const nextToken = result.continuation_token ?? continuationToken
  if (result.status === 'succeeded') {
    return
  }
  if (result.status === 'failed') {
    trace(logWarn, POLL_COMPLETION, 'CREDENTIAL-NOT-SAVED', { polls: attempt })
    // Entra accepts the new password again with this token.
    throw new PasswordResetError(passwordResetFailure.passwordNotSaved, {
      errorCode: 'reset_failed',
      continuationToken: nextToken
    })
  }

  await wait(intervalMs)
  await pollUntilComplete(nextToken, intervalMs, remaining - 1)
}

/** Sets the new password and waits for Entra to confirm it has been changed. */
export async function setNewPassword(request, newPassword) {
  const pending = requirePending(request)
  if (!pending.verified) {
    throw new PasswordResetError(passwordResetFailure.expired)
  }

  try {
    const submitted = await resetPost('submit', {
      continuation_token: pending.continuationToken,
      new_password: newPassword
    })
    const intervalMs = Math.min(
      Number(submitted.poll_interval ?? 1) * MS_PER_SECOND,
      MAX_POLL_INTERVAL_MS
    )
    await pollUntilComplete(submitted.continuation_token, intervalMs, MAX_POLLS)
    discardPendingPasswordReset(request)
    trace(logInfo, 'setNewCredential', SUCCESS, undefined, request.logger)
  } catch (error) {
    const resetError = toResetError(error)
    trace(
      logWarn,
      'setNewCredential',
      'FAILURE',
      { reason: cdpSafeReason(resetError.reason) },
      request.logger
    )
    if (resetError.continuationToken) {
      savePending(request, {
        ...pending,
        continuationToken: resetError.continuationToken
      })
      throw resetError
    }
    // A rejected password can be retried with the same continuation token.
    if (!PASSWORD_SUBERRORS.has(resetError.subError)) {
      discardPendingPasswordReset(request)
    }
    throw resetError
  }
}
