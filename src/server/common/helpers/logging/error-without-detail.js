/**
 * Returns a copy of an error that keeps only its type and code. Use before `logError` when the
 * original message may embed hosts, URLs, addresses or tokens (HTTP, Redis and auth libraries).
 * @param {unknown} error
 * @param {string} message - fixed, safe message to log instead of the original one
 */
export function errorWithoutDetail(error, message) {
  return Object.assign(new Error(message), {
    name: error?.name,
    code: error?.code ?? error?.cause?.code
  })
}
