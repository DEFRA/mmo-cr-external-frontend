import { t } from '#/server/common/helpers/i18n/translator.js'

import { randomUUID } from 'node:crypto'
import Boom from '@hapi/boom'
import { config } from '#/config/config.js'
import { replacementPayload } from '#/server/common/helpers/journey/catch-record-payload.js'
import { MapStatisticalAreasReferenceDataError } from '#/server/common/clients/map-statistical-areas-reference-data.js'
import {
  catchRecordService,
  liveCatchRecords
} from '#/server/common/helpers/journey/catch-record-service.js'
import {
  getJourneyState,
  resumeDraftPath,
  setJourneyState
} from '#/server/common/helpers/journey/navigation.js'
import { recordJourney } from '#/server/common/helpers/journey/catch-record-mapping.js'
import { buildPagination } from '#/server/common/helpers/records/pagination.js'
import {
  getStatusDisplay,
  getRecordStatus,
  getRecordDisplayStatus
} from '#/server/common/helpers/records/status-display.js'
import { submittedSummary } from './submitted-summary.js'
import { localizeSummarySections } from '#/server/common/helpers/records/localize-summary.js'
import { getSignedInAccount } from '#/server/common/helpers/auth/session.js'
import { statusCodes } from '#/server/common/constants/status-codes.js'
import { isPositiveInteger } from '#/server/common/clients/catch-recording-validation.js'
import { logError, logInfo } from '#/server/common/helpers/logging/trace-log.js'

const LOG_JOURNEY = 'CATCH-SUBMISSION'
const LOG_ENTITY = 'CATCH-RECORD'
const SUCCESS = 'SUCCESS'

const trace = (request, fn, message, { reference, data } = {}) =>
  logInfo({
    journey: LOG_JOURNEY,
    reference,
    entity: LOG_ENTITY,
    fn,
    message,
    data,
    logger: request.logger
  })

const RECORD_LIST_LIMIT = 100
const BACK_LINK_TEXT_KEY = 'header.back'
const SUBMISSION_WAIT_MS = 5000
const SUBMISSION_POLL_MS = 100

// The listing is owner-scoped and the backend records the owner as createdBy, so every
// listed record was created by the signed-in user. Names are shown as initial and surname;
// without a profile name, one is derived from the email address (e.g. jo.bloggs@… → J.Bloggs).
function createdByLabel(account) {
  const parts = nameParts(account?.name) ?? nameParts(emailName(account?.email))
  if (!parts) {
    return ''
  }
  if (parts.length > 1) {
    return `${parts[0][0]}.${parts.at(-1)}`
  }
  return parts[0]
}

function nameParts(name) {
  const parts = name?.trim().split(/\s+/).filter(Boolean) ?? []
  return parts.length ? parts : null
}

function emailName(email) {
  return email
    ?.split('@')[0]
    .split(/[._-]+/)
    .filter(Boolean)
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(' ')
}

export async function listLiveRecords(request, h) {
  const { client, correlationId } = catchRecordService(request)
  const result = await client.listRecords({
    limit: RECORD_LIST_LIMIT,
    status: request.query.status,
    correlationId
  })
  const pagination = buildPagination({
    items: result.items,
    page: request.query.page || 1,
    pageSize: 10
  })
  const records = await Promise.all(
    pagination.pageItems.map(async (summary) => {
      const record =
        summary.status === 'SUBMITTED' && summary.displayStatus !== 'Late'
          ? await client.getRecord({ catchRecordId: summary.id, correlationId })
          : summary
      return {
        ...record,
        displayStatus: getRecordDisplayStatus(record),
        statusTagClasses: getStatusDisplay(getRecordStatus(record)).tagClasses
      }
    })
  )
  return h.view('live-records/list', {
    pageTitle: t('home.title'),
    heading: t('home.title'),
    bodyClasses: 'app-records-page',
    backLink: { href: '/', text: t(BACK_LINK_TEXT_KEY) },
    recordDetailsEnabled: liveCatchRecords(),
    createdBy: createdByLabel(getSignedInAccount(request)),
    records,
    pagination,
    paginationItems: Array.from(
      { length: pagination.pageCount },
      (_, index) => ({
        number: index + 1,
        href: `?page=${index + 1}&status=${request.query.status || ''}`,
        current: index + 1 === pagination.currentPage
      })
    ),
    bounded: result.count === RECORD_LIST_LIMIT,
    statusFilter: request.query.status || ''
  })
}

export async function showLiveRecord(request, h) {
  const { client, correlationId } = catchRecordService(request)
  const record = await client.getRecord({
    catchRecordId: request.params.recordId,
    correlationId
  })
  const submissions = await client.listSubmissions({
    catchRecordId: record.id,
    correlationId
  })
  request.yar.set('recordAction', {
    id: record.id,
    version: record.version,
    key: randomUUID()
  })
  const submitted = record.status === 'SUBMITTED'
  return h.view(submitted ? 'live-records/submitted' : 'live-records/details', {
    pageTitle: t('liveRecords.recordFor', {
      vesselName: record.vessel.nameSnapshot
    }),
    record: { ...record, displayStatus: getRecordDisplayStatus(record) },
    sections: submitted
      ? localizeSummarySections(submittedSummary(record))
      : undefined,
    latestPdf: submissions.submissions
      .filter((submission) =>
        submission.artifacts.some((artifact) => artifact.type === 'pdf')
      )
      .toSorted(
        (first, second) => second.submissionNumber - first.submissionNumber
      )[0],
    completionEnabled: config.get('catchRecording.completionEnabled'),
    submissions: submissions.submissions,
    recordPath: `/records/${encodeURIComponent(record.id)}`,
    backLink: { href: '/records', text: t(BACK_LINK_TEXT_KEY) },
    actionKey: request.yar.get('recordAction').key
  })
}

function requireRecordAction(request) {
  if (
    request.params.action === 'complete' &&
    !config.get('catchRecording.completionEnabled')
  ) {
    throw Boom.notFound()
  }
  const action = request.yar.get('recordAction')
  if (
    !action ||
    action.id !== request.params.recordId ||
    request.payload?.actionKey !== action.key
  ) {
    throw Boom.badRequest(t('catchRecord.error.openRecordBeforeAction'))
  }
  return action
}

async function deleteRecordAction(request, h, client, input) {
  await client.deleteRecord(input)
  if (getJourneyState(request).catchRecordId === input.catchRecordId) {
    request.yar.set('journey', {})
  }
  request.yar.clear('recordAction')
  trace(request, 'deleteRecordAction', SUCCESS)
  return h.redirect('/records').code(statusCodes.seeOther)
}

async function completeRecordAction(request, h, client, input, record) {
  if (record.status !== 'SUBMITTED') {
    throw Boom.conflict(t('catchRecord.error.onlySubmittedCompletable'))
  }
  await client.completeRecord(input)
  request.yar.clear('recordAction')
  trace(request, 'completeRecordAction', SUCCESS, {
    reference: record.catchRecordReference
  })
  return h
    .redirect(`/records/${encodeURIComponent(input.catchRecordId)}`)
    .code(statusCodes.seeOther)
}

async function openRecordJourney(request, h, client, input, record) {
  const journey = recordJourney(record)
  const editing = request.params.action === 'edit'
  if (!editing && record.status !== 'DRAFT') {
    throw Boom.conflict(t('catchRecord.error.onlyDraftResumable'))
  }
  if (editing && record.status === 'SUBMITTED') {
    return h
      .redirect(`/records/${encodeURIComponent(record.id)}/edit-reason`)
      .code(statusCodes.seeOther)
  }
  if (editing) {
    const saved = await client.startEdit(input)
    journey.version = saved.version
  }
  request.yar.set('journey', journey)
  request.yar.clear('recordAction')
  trace(request, 'openRecordJourney', SUCCESS, {
    reference: record.catchRecordReference,
    data: { action: request.params.action }
  })
  return h
    .redirect(editing ? '/trip-date' : resumeDraftPath(request))
    .code(statusCodes.seeOther)
}

export async function recordAction(request, h) {
  const action = requireRecordAction(request)
  const { client, correlationId } = catchRecordService(request)
  const input = {
    catchRecordId: action.id,
    version: action.version,
    idempotencyKey: action.key,
    correlationId
  }
  if (request.params.action === 'delete') {
    return deleteRecordAction(request, h, client, input)
  }
  const record = await client.getRecord(input)
  if (request.params.action === 'complete') {
    return completeRecordAction(request, h, client, input, record)
  }
  return openRecordJourney(request, h, client, input, record)
}

export async function showHistory(request, h) {
  const { client, correlationId } = catchRecordService(request)
  const input = {
    catchRecordId: request.params.recordId,
    correlationId
  }
  const [history, record] = await Promise.all([
    client.getHistory(input),
    client.getRecord(input)
  ])
  return h.view('live-records/history', {
    pageTitle: t('web.live-records.history.copy.3.1'),
    history: { ...history, displayStatus: getRecordDisplayStatus(record) },
    backLink: {
      href: `/records/${encodeURIComponent(request.params.recordId)}`,
      text: t(BACK_LINK_TEXT_KEY)
    }
  })
}

export async function downloadArtifact(request, h) {
  const { client, correlationId } = catchRecordService(request)
  const { artifactType, submissionNumber, recordId } = request.params
  const artifact = await client.downloadArtifact({
    catchRecordId: recordId,
    artifactType,
    submissionNumber,
    correlationId
  })
  trace(request, 'downloadArtifact', SUCCESS, {
    data: { artifactType, submissionNumber }
  })
  const filename = artifact.filename?.endsWith(`.${artifactType}`)
    ? artifact.filename
    : `catch-record-${submissionNumber}.${artifactType}`
  return h
    .response(artifact.body)
    .type(artifactType === 'pdf' ? 'application/pdf' : 'application/json')
    .header('Content-Disposition', `attachment; filename="${filename}"`)
    .header('Cache-Control', 'private, no-store')
}

export async function submitLiveRecord(request, h) {
  const state = getJourneyState(request)
  if (state.catchRecordPendingTrip) {
    throw Boom.badRequest(t('catchRecord.error.completeTripBeforeSubmit'), {
      catchRecordError: true
    })
  }
  if (state.catchRecordReloadRequired) {
    throw Boom.conflict(t('catchRecord.error.reopenBeforeSubmitting'), {
      catchRecordError: true
    })
  }
  if (request.payload?.submissionKey !== state.submissionKey) {
    throw Boom.badRequest(t('catchRecord.error.reviewBeforeSubmitting'))
  }
  if (!state.catchRecordId || !state.submissionKey) {
    throw Boom.badRequest(t('catchRecord.error.reviewBeforeSubmitting'))
  }
  const coordinator = request.server.app.submissionCoordinator
  const key = `catch-submission:${request.yar.id}:${state.catchRecordId}:${state.submissionKey}`
  const token = await coordinator.claim(key)
  if (!token) {
    return waitForSubmission(request, h, coordinator, key)
  }

  try {
    const result = await performLiveSubmission(request, state)
    setJourneyState(request, result)
    try {
      if (!(await coordinator.complete(key, token, result))) {
        throw new Error('Submission coordination claim expired')
      }
    } catch (error) {
      logError({
        journey: LOG_JOURNEY,
        entity: LOG_ENTITY,
        fn: 'submitLiveRecord',
        message: 'COORDINATION-FAILURE',
        error,
        logger: request.logger
      })
    }
    return h.redirect('/confirmation').code(statusCodes.seeOther)
  } catch (error) {
    try {
      await coordinator.release(key, token)
    } catch (releaseError) {
      logError({
        journey: LOG_JOURNEY,
        entity: LOG_ENTITY,
        fn: 'submitLiveRecord',
        message: 'COORDINATION-RELEASE-FAILURE',
        error: releaseError,
        logger: request.logger
      })
    }
    throw error
  }
}

async function waitForSubmission(request, h, coordinator, key) {
  const deadline = Date.now() + SUBMISSION_WAIT_MS
  do {
    const entry = await coordinator.get(key)
    if (entry?.status === 'complete') {
      setJourneyState(request, entry.result)
      return h.redirect('/confirmation').code(statusCodes.seeOther)
    }
    if (!entry) {
      break
    }
    if (entry.status !== 'pending') {
      throw new Error('Unexpected submission coordination state')
    }
    await new Promise((resolve) => setTimeout(resolve, SUBMISSION_POLL_MS))
  } while (Date.now() < deadline)

  return h.view('live-records/submission-in-progress', {
    pageTitle: t('checkAnswers.submissionPending.heading'),
    heading: t('checkAnswers.submissionPending.heading')
  })
}

async function performLiveSubmission(request, state) {
  const { client, correlationId } = catchRecordService(request)
  await saveReviewedRecord(request, client, correlationId)
  const reviewed = getJourneyState(request)
  let saved
  try {
    saved = await client.submitRecord({
      catchRecordId: state.catchRecordId,
      version: reviewed.submissionVersion,
      idempotencyKey: state.submissionKey,
      correlationId
    })
  } catch (error) {
    logError({
      journey: LOG_JOURNEY,
      reference: state.reference,
      entity: LOG_ENTITY,
      fn: 'submitLiveRecord',
      message: 'FAILURE',
      error,
      logger: request.logger
    })
    throw error
  }
  trace(request, 'submitLiveRecord', SUCCESS, {
    reference: saved.catchRecordReference ?? state.reference,
    data: { version: saved.version }
  })
  return {
    version: saved.version,
    submittedRecordId: saved.id,
    submittedPdfSubmissionNumber: latestPdfSubmissionNumber(saved.artifacts),
    reference: saved.catchRecordReference,
    submissionVersion: reviewed.submissionVersion,
    replacementSubmissionKey: state.submissionKey
  }
}

// `artifacts` accumulates across every submission, so the newest receipt has the highest number.
function latestPdfSubmissionNumber(artifacts) {
  const numbers = (Array.isArray(artifacts) ? artifacts : [])
    .filter(
      (artifact) =>
        artifact?.type === 'PDF_RECEIPT' &&
        isPositiveInteger(artifact.submissionNumber)
    )
    .map((artifact) => artifact.submissionNumber)
  return numbers.length ? Math.max(...numbers) : null
}

async function saveReviewedRecord(request, client, correlationId) {
  const state = getJourneyState(request)
  if (state.replacementSubmissionKey === state.submissionKey) {
    return
  }
  const record = await client.getRecord({
    catchRecordId: state.catchRecordId,
    correlationId
  })
  if (record.status !== 'DRAFT' || record.version !== state.submissionVersion) {
    throw Boom.conflict(t('catchRecord.error.recordChangedBeforeSubmitting'), {
      catchRecordError: true
    })
  }
  let payload
  try {
    payload = await replacementPayload(request, record)
  } catch (error) {
    if (error instanceof MapStatisticalAreasReferenceDataError) {
      throw Boom.serverUnavailable(
        t('catchRecord.error.statisticalAreasUnavailable'),
        { catchRecordError: true }
      )
    }
    throw error
  }
  let saved
  try {
    saved = await client.replaceRecord({
      catchRecordId: state.catchRecordId,
      version: state.submissionVersion,
      payload,
      correlationId
    })
  } catch (error) {
    setJourneyState(request, { catchRecordReloadRequired: true })
    throw error
  }
  trace(request, 'saveReviewedRecord', SUCCESS, {
    reference: state.reference,
    data: { version: saved.version }
  })
  setJourneyState(request, {
    version: saved.version,
    submissionVersion: saved.version,
    replacementSubmissionKey: state.submissionKey
  })
}
