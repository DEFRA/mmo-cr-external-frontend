// @ts-nocheck
import { config } from '#/config/config.js'
import { referenceDataError } from '#/server/common/helpers/reference-data/reference-data-error.js'
import { currentAccessToken } from '#/server/common/helpers/auth/request-context.js'
import { createVesselsReferenceDataClient } from '#/server/common/clients/vessels-reference-data.js'

const client = createVesselsReferenceDataClient({
  serviceUrl: config.get('referenceData.serviceUrl'),
  token: currentAccessToken,
  timeoutMs: config.get('referenceData.timeoutMs')
})

export async function getVesselCatalogue() {
  try {
    return await client.getVessels()
  } catch (error) {
    throw referenceDataError(
      error,
      'Vessels reference data is temporarily unavailable'
    )
  }
}

export async function getVesselItem(id) {
  try {
    return await client.getVessel(id)
  } catch (error) {
    throw referenceDataError(
      error,
      'Vessels reference data is temporarily unavailable'
    )
  }
}
