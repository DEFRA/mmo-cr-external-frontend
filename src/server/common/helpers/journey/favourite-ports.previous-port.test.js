const { journey, live } = vi.hoisted(() => ({
  journey: { state: {} },
  live: { enabled: false }
}))

vi.mock('./navigation.js', () => ({
  getJourneyState: vi.fn(() => journey.state),
  setJourneyState: vi.fn()
}))

vi.mock('./catch-record-service.js', () => ({
  liveCatchRecords: vi.fn(() => live.enabled)
}))

import {
  portSelectionPath,
  previousPortForConfirmation
} from './favourite-ports.js'

function requestWith({ state = {}, previousTripPort, query = {} } = {}) {
  journey.state = state
  return {
    query,
    yar: {
      get: (key) => (key === 'previousTripPort' ? previousTripPort : undefined)
    }
  }
}

describe('#previousPortForConfirmation', () => {
  beforeEach(() => {
    live.enabled = false
  })

  test('Should offer the only favourite port when there is no previous trip port', () => {
    const request = requestWith({ state: { favouritePorts: ['GBPLY'] } })

    expect(previousPortForConfirmation(request)).toBe('GBPLY')
  })

  test('Should not offer a port when there are several favourites and no previous trip port', () => {
    const request = requestWith({
      state: { favouritePorts: ['GBPLY', 'GBNYL'] }
    })

    expect(previousPortForConfirmation(request)).toBeUndefined()
  })

  test('Should offer the previous trip port when it is one of several favourites', () => {
    const request = requestWith({
      state: { favouritePorts: ['GBPLY', 'GBNYL'] },
      previousTripPort: 'GBNYL'
    })

    expect(previousPortForConfirmation(request)).toBe('GBNYL')
  })

  test('Should not offer a previous trip port that is no longer a favourite', () => {
    const request = requestWith({
      state: { favouritePorts: ['GBPLY'] },
      previousTripPort: 'GBNYL'
    })

    expect(previousPortForConfirmation(request)).toBeUndefined()
  })

  test.each([
    ['the departure port is already answered', { departurePort: 'GBPLY' }],
    ['port selection has started', { portSelectionStarted: true }]
  ])('Should not offer a port when %s', (_case, answered) => {
    const request = requestWith({
      state: { favouritePorts: ['GBPLY'], ...answered }
    })

    expect(previousPortForConfirmation(request)).toBeUndefined()
  })

  test('Should offer the saved same port of a live catch record, not a favourite', () => {
    live.enabled = true
    const request = requestWith({
      state: {
        favouritePorts: ['GBNYL'],
        catchRecordId: 'record-1',
        departurePort: 'GBPLY',
        returnPort: 'GBPLY'
      }
    })

    expect(previousPortForConfirmation(request)).toBe('GBPLY')
  })

  test('Should not offer a port for a live catch record without saved ports', () => {
    live.enabled = true
    const request = requestWith({
      state: { favouritePorts: ['GBPLY'], catchRecordId: 'record-1' }
    })

    expect(previousPortForConfirmation(request)).toBeUndefined()
  })
})

describe('#portSelectionPath', () => {
  test('Should keep the path unchanged outside Check your answers', () => {
    const request = requestWith({ query: {} })

    expect(portSelectionPath(request, '/departure-port')).toBe(
      '/departure-port'
    )
  })

  test.each([
    ['/departure-port', '/departure-port?return=/check-answers'],
    ['/add-port?for=departure', '/add-port?for=departure&return=/check-answers']
  ])('Should return %s to Check your answers', (path, expected) => {
    const request = requestWith({ query: { return: '/check-answers' } })

    expect(portSelectionPath(request, path)).toBe(expected)
  })
})
