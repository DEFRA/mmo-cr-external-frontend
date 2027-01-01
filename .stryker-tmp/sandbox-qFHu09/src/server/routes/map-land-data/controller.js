// @ts-nocheck
import { config } from '#/config/config.js'
import { currentAccessToken } from '#/server/common/helpers/auth/request-context.js'
import { createMapLandReferenceDataClient } from '#/server/common/clients/map-land-reference-data.js'
import { createGeoJsonProxyController } from '#/server/common/helpers/map-data/geojson-proxy-controller.js'

const client = createMapLandReferenceDataClient({
  serviceUrl: config.get('referenceData.serviceUrl'),
  token: currentAccessToken,
  timeoutMs: config.get('referenceData.timeoutMs')
})

export const mapLandDataController = createGeoJsonProxyController({
  loadLayer: () => client.getLand(),
  unavailableMessage: 'Map land reference data is temporarily unavailable'
})
