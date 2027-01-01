// @ts-nocheck
import { t } from '#/server/common/helpers/i18n/translator.js'

import { getData } from '#/server/common/data/get-data.js'
import Boom from '@hapi/boom'
import { liveCatchRecords } from '#/server/common/helpers/journey/catch-record-service.js'
import { getJourneyState } from '#/server/common/helpers/journey/navigation.js'

const pageTitle = () => t('catchRecord.submissionSuccess.heading')

export const confirmationController = {
  handler(request, h) {
    const state = getJourneyState(request)
    if (liveCatchRecords() && !state.submittedRecordId) {
      throw Boom.badRequest('Submit your record first')
    }
    const { reference } = liveCatchRecords() ? state : getData('confirmation')
    const pdfSubmissionNumber = liveCatchRecords()
      ? state.submittedPdfSubmissionNumber
      : null

    return h.view('confirmation/index', {
      pageTitle: pageTitle(),
      heading: pageTitle(),
      backLink: {
        href: '/records',
        text: t('header.back')
      },
      reference,
      pdfHref: pdfSubmissionNumber
        ? `/records/${encodeURIComponent(state.submittedRecordId)}/submissions/${pdfSubmissionNumber}/pdf`
        : null
    })
  }
}
