// @ts-nocheck
import { config } from '#/config/config.js'
import { currentAccessToken } from '#/server/common/helpers/auth/request-context.js'
import { createMapPortsReferenceDataClient } from '#/server/common/clients/map-ports-reference-data.js'
import { createGeoJsonProxyController } from '#/server/common/helpers/map-data/geojson-proxy-controller.js'

const client = createMapPortsReferenceDataClient({
  serviceUrl: config.get('referenceData.serviceUrl'),
  token: currentAccessToken,
  timeoutMs: config.get('referenceData.timeoutMs')
})

export const mapPortsDataController = createGeoJsonProxyController({
  loadLayer: () => client.getPorts(),
  unavailableMessage: 'Map ports reference data is temporarily unavailable'
})
