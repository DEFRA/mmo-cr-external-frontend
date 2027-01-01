// @ts-nocheck
import inert from '@hapi/inert'

import { about } from '../routes/about/index.js'
import { health } from '../routes/health/index.js'
import { guidance } from '../routes/guidance/index.js'
import { privacyNotice } from '../routes/privacy-notice/index.js'
import { cookies } from '../routes/cookies/index.js'
import { signIn } from '../routes/sign-in/index.js'
import { forgottenPassword } from '../routes/forgotten-password/index.js'
import { signOut } from '../routes/sign-out/index.js'
import { records } from '../routes/records/index.js'
import { recordDetails } from '../routes/record-details/index.js'
import { editCatchRecordReason } from '../routes/edit-catch-record-reason/index.js'
import { editCatchRecordReview } from '../routes/edit-catch-record-review/index.js'
import { draft } from '../routes/draft/index.js'
import { selectVessel } from '../routes/select-vessel/index.js'
import { tripDate } from '../routes/trip-date/index.js'
import { tripDepartureDate } from '../routes/trip-departure-date/index.js'
import { tripReturnDate } from '../routes/trip-return-date/index.js'
import { departurePort } from '../routes/departure-port/index.js'
import { returnPort } from '../routes/return-port/index.js'
import { addPort } from '../routes/add-port/index.js'
import { confirmSamePort } from '../routes/confirm-same-port/index.js'
import { gearSelection } from '../routes/gear-selection/index.js'
import { addGear } from '../routes/add-gear/index.js'
import { removeGear } from '../routes/remove-gear/index.js'
import { statisticalArea } from '../routes/statistical-area/index.js'
import { mapStatisticalAreasData } from '../routes/map-statistical-areas-data/index.js'
import { mapLandData } from '../routes/map-land-data/index.js'
import { mapPortsData } from '../routes/map-ports-data/index.js'
import { statisticalAreaOther } from '../routes/statistical-area-other/index.js'
import { speciesSelection } from '../routes/species-selection/index.js'
import { addSpecies } from '../routes/add-species/index.js'
import { removeSpecies } from '../routes/remove-species/index.js'
import { catchNotLanded } from '../routes/catch-not-landed/index.js'
import { speciesNotLanded } from '../routes/species-not-landed/index.js'
import { checkAnswers } from '../routes/check-answers/index.js'
import { confirmation } from '../routes/confirmation/index.js'
import { account } from '../routes/account/index.js'
import { removePort } from '../routes/remove-port/index.js'
import { addSkipper } from '../routes/add-skipper/route.js'
import { skipperDetails } from '../routes/skipper-details/route.js'
import { skipperCheck } from '../routes/skipper-check/route.js'
import { skipperConfirmation } from '../routes/skipper-confirmation/route.js'
import { removeSkipper } from '../routes/remove-skipper/index.js'
import { changeEmail } from '../routes/change-email/route.js'
import { resetPassword } from '../routes/reset-password/route.js'
import { passwordResetSuccessful } from '../routes/password-reset-successful/route.js'
import { changeVesselOwner } from '../routes/change-vessel-owner/route.js'
import { changeAddress } from '../routes/change-address/route.js'
import { changeContactNumber } from '../routes/change-contact-number/route.js'
import { notImplemented } from '../routes/not-implemented/index.js'
import { serveStaticFiles } from './serve-static-files.js'
import { config } from '#/config/config.js'
import { catchRecordPersistence } from './catch-record-persistence.js'
import { liveRecords } from '../routes/live-records/index.js'

export const router = {
  plugin: {
    name: 'router',
    async register(server) {
      await server.register([inert])
      await server.register(catchRecordPersistence)
      await server.register(liveRecords)

      // Health-check route. Used by platform to check if service is running, do not remove!
      await server.register([health])

      // Application specific routes, add your own routes here
      await server.register([
        about,
        guidance,
        privacyNotice,
        cookies,
        signIn,
        forgottenPassword,
        signOut,
        records,
        recordDetails,
        editCatchRecordReason,
        editCatchRecordReview,
        draft,
        selectVessel,
        tripDate,
        tripDepartureDate,
        tripReturnDate,
        departurePort,
        returnPort,
        addPort,
        confirmSamePort,
        gearSelection,
        addGear,
        removeGear,
        mapLandData,
        mapPortsData,
        mapStatisticalAreasData,
        statisticalArea,
        statisticalAreaOther,
        speciesSelection,
        addSpecies,
        removeSpecies,
        catchNotLanded,
        speciesNotLanded,
        checkAnswers,
        confirmation,
        account,
        removePort,
        addSkipper,
        skipperDetails,
        skipperCheck,
        skipperConfirmation,
        removeSkipper,
        changeEmail,
        resetPassword,
        passwordResetSuccessful,
        changeVesselOwner,
        changeAddress,
        changeContactNumber,
        notImplemented
      ])

      // Static assets
      if (!config.get('isProduction') && !config.get('isTest')) {
        await (async () => {
          const createViteServer = (await import('vite')).createServer
          const vite = await createViteServer({
            server: { middlewareMode: true },
            appType: 'custom'
          })

          await server.register({
            plugin: (await import('@defra/hapi-connect')).default,
            options: {
              path: '/public',
              middleware: [vite.middlewares]
            }
          })
        })()
      } else {
        server.register(serveStaticFiles)
      }
    }
  }
}
