// @ts-nocheck
import { runWithRequest } from '#/server/common/helpers/auth/request-context.js'

// Same technique as the i18n plugin and @defra/hapi-tracing: run the request lifecycle inside
// an AsyncLocalStorage store so handlers' downstream calls can resolve the current request.
export const requestContext = {
  plugin: {
    name: 'request-context',
    register(server) {
      server.ext('onRequest', (request, h) => {
        const lifecycle = request._lifecycle.bind(request)
        request._lifecycle = (...args) =>
          runWithRequest(request, () => lifecycle(...args))
        return h.continue
      })
    }
  }
}
