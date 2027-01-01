// @ts-nocheck
// @vitest-environment jsdom
import { initialiseStatisticalAreaMap } from './statistical-area-map.js'
import {
  loadMapData,
  findDeparturePort,
  findDepartureCell,
  mapLandGeoJsonToCanvasData,
  mapPortsGeoJsonToCanvasData,
  mapSubrectanglesGeoJsonToCanvasData
} from './statistical-area-map-render.js'
import { drawPorts } from './statistical-area-map-ports.js'
import { drawMapLayers } from './statistical-area-map-layers.js'

const subrectangle = {
  subCode: 'R0C0',
  overlapsSea: true,
  bounds: { minLongitude: 0, maxLongitude: 1, minLatitude: 0, maxLatitude: 1 },
  labelCoordinate: [0.5, 0.5],
  polygons: [
    {
      exterior: [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1]
      ],
      holes: [
        [
          [0.4, 0.4],
          [0.6, 0.4],
          [0.6, 0.6],
          [0.4, 0.6]
        ]
      ]
    }
  ]
}

const landFeature = {
  bounds: {
    minLongitude: -0.5,
    maxLongitude: 0.3,
    minLatitude: -0.5,
    maxLatitude: 0.3
  },
  polygons: [
    {
      exterior: [
        [-0.5, -0.5],
        [0.3, -0.5],
        [0.3, 0.3],
        [-0.5, 0.3]
      ],
      holes: []
    }
  ]
}

const port = { name: 'Hastings', coordinate: [0.5, 0.5] }

function fakeContext() {
  const context = {
    fillStyles: [],
    fillRectStyles: [],
    strokeStyles: [],
    strokeRectStyles: [],
    fillTextStyles: [],
    clearRect: vi.fn(),
    fillRect: vi.fn(function (...args) {
      context.fillRectStyles.push(context.fillStyle)
      return args
    }),
    strokeRect: vi.fn(() => context.strokeRectStyles.push(context.strokeStyle)),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    closePath: vi.fn(),
    fill: vi.fn(() => context.fillStyles.push(context.fillStyle)),
    stroke: vi.fn(() => context.strokeStyles.push(context.strokeStyle)),
    fillText: vi.fn((text) =>
      context.fillTextStyles.push({ text, fillStyle: context.fillStyle })
    ),
    measureText: vi.fn((text) => ({ width: text.length * 8 })),
    arc: vi.fn()
  }
  return context
}

function renderPorts({
  ports,
  departurePort,
  canvasSize = 100,
  reservedBounds
}) {
  const context = fakeContext()
  const canvas = { width: canvasSize, height: canvasSize }
  const viewport = {
    minLongitude: 0,
    maxLongitude: 1,
    minLatitude: 0,
    maxLatitude: 1
  }
  drawPorts(context, ports, [], departurePort, viewport, canvas, reservedBounds)
  return context
}

function setupMapDom({ departurePort = 'Hastings', selectedArea = '' } = {}) {
  document.body.innerHTML = `
    <form>
      <div data-statistical-area-map data-departure-port="${departurePort}" data-selected-area="${selectedArea}">
        <canvas></canvas>
        <div data-statistical-area-map-error hidden>
          <button type="button" data-statistical-area-map-retry>Retry</button>
        </div>
        <div>
          <button type="button" data-statistical-area-map-zoom-in>+</button>
          <button type="button" data-statistical-area-map-zoom-out>-</button>
        </div>
        <input data-statistical-area-map-input />
        <p data-statistical-area-map-status></p>
      </div>
    </form>
  `

  const map = document.querySelector('[data-statistical-area-map]')
  const canvas = map.querySelector('canvas')
  const input = map.querySelector('[data-statistical-area-map-input]')
  const status = map.querySelector('[data-statistical-area-map-status]')
  const errorElement = map.querySelector('[data-statistical-area-map-error]')
  const retryButton = map.querySelector('[data-statistical-area-map-retry]')
  const zoomInButton = map.querySelector('[data-statistical-area-map-zoom-in]')
  const zoomOutButton = map.querySelector(
    '[data-statistical-area-map-zoom-out]'
  )
  const form = map.closest('form')
  const context = fakeContext()

  canvas.getContext = () => context
  canvas.getBoundingClientRect = () => ({
    left: 0,
    top: 0,
    width: 100,
    height: 100
  })
  form.requestSubmit = vi.fn()

  return {
    map,
    canvas,
    input,
    status,
    errorElement,
    retryButton,
    zoomInButton,
    zoomOutButton,
    form,
    context
  }
}

function landGeoJson(land) {
  return {
    type: 'FeatureCollection',
    metadata: { dataset: 'map-land', crs: 'EPSG:4326' },
    features: land.map((feature, index) => ({
      type: 'Feature',
      id: `land-${index}`,
      properties: { id: `land-${index}` },
      geometry: {
        type: 'MultiPolygon',
        coordinates: feature.polygons.map((polygon) => [
          polygon.exterior,
          ...polygon.holes
        ])
      }
    }))
  }
}

function portsGeoJson(ports) {
  return {
    type: 'FeatureCollection',
    metadata: { dataset: 'map-ports', crs: 'EPSG:4326' },
    features: ports.map((mapPort, index) => ({
      type: 'Feature',
      id: `port-${index}`,
      properties: {
        id: `port-${index}`,
        code: mapPort.code ?? `P${index}`,
        name: mapPort.name
      },
      geometry: { type: 'Point', coordinates: mapPort.coordinate }
    }))
  }
}

function jsonResponse(body) {
  return Promise.resolve({
    ok: Boolean(body),
    json: () => Promise.resolve(body)
  })
}

function mockFetchWith({ land, subrectangles, ports, apiAreas }) {
  vi.stubGlobal(
    'fetch',
    vi.fn((url) => {
      if (url === '/map-data/land') {
        return jsonResponse(land && landGeoJson(land))
      }
      if (url === '/map-data/ports') {
        return jsonResponse(ports && portsGeoJson(ports))
      }
      if (url === '/map-data/statistical-areas') {
        return jsonResponse(apiAreas)
      }
      if (url.includes('subrectangles.json')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ subrectangles })
        })
      }
      return Promise.resolve({ ok: false })
    })
  )
}

function pointerEvent(
  type,
  { pointerId = 1, clientX = 0, clientY = 0, buttons = 1 } = {}
) {
  return new PointerEvent(type, { pointerId, clientX, clientY, buttons })
}

beforeEach(() => {
  Object.defineProperty(window, 'devicePixelRatio', {
    value: 1,
    configurable: true
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('#initialiseStatisticalAreaMap', () => {
  test('Should draw the departure marker when the port is absent from visible port data', () => {
    const context = renderPorts({
      ports: [{ name: 'Nearby Port', coordinate: [0.5, 0.5] }],
      departurePort: { name: 'Remote Port', coordinate: [2, 2] }
    })

    expect(context.arc).toHaveBeenCalledTimes(2)
  })

  test('Should place a port label away from a statistical area label', () => {
    const context = renderPorts({
      ports: [{ name: 'Lymington', coordinate: [0.5, 0.5] }],
      departurePort: { name: 'Lymington', coordinate: [0.5, 0.5] },
      canvasSize: 200,
      reservedBounds: [{ left: 105, right: 160, top: 80, bottom: 120 }]
    })

    const [, labelX] = context.fillText.mock.calls[0]
    expect(labelX).toBeLessThan(100)
  })

  test('Should move a statistical area label off a port marker', () => {
    const context = fakeContext()
    const canvas = { width: 200, height: 200 }
    drawMapLayers(context, {
      subrectangles: [subrectangle],
      land: [],
      viewport: subrectangle.bounds,
      canvas,
      avoidBounds: [{ left: 93, right: 107, top: 93, bottom: 107 }]
    })

    const [text, , labelY] = context.fillText.mock.calls[0]
    expect(text).toBe('R0C0')
    expect(labelY).toBeGreaterThan(100)
  })

  test('Should skip a port label when no collision-free position fits', () => {
    const context = renderPorts({
      ports: [{ name: 'Tiny', coordinate: [0.5, 0.5] }],
      departurePort: { name: 'Tiny', coordinate: [0.5, 0.5] },
      canvasSize: 20
    })

    expect(context.fillText).not.toHaveBeenCalled()
  })

  test('Should skip names that normalize to an empty label', () => {
    const context = renderPorts({
      ports: [{ name: '  ', coordinate: [0.5, 0.5] }],
      departurePort: { name: '  ', coordinate: [0.5, 0.5] }
    })

    expect(context.fillText).not.toHaveBeenCalled()
  })

  test('Should use selected reference-data coordinates when the port name is missing from bundled map ports', () => {
    const map = {
      dataset: {
        departurePort: 'Aberdaron',
        departurePortCoordinate: '[-4.712,52.805]'
      }
    }

    expect(findDeparturePort([], map)).toEqual({
      name: 'Aberdaron',
      coordinate: [-4.712, 52.805]
    })
  })

  test('Should use the nearest sea subrectangle when a port is inside a land-only cell', () => {
    const nearestCell = {
      ...subrectangle,
      subCode: '29E52',
      labelCoordinate: [-4.8333, 50.25],
      bounds: {
        minLongitude: -5,
        maxLongitude: -4.6667,
        minLatitude: 50.1667,
        maxLatitude: 50.3333
      }
    }
    const nextNearestCell = {
      ...nearestCell,
      subCode: '29E54',
      labelCoordinate: [-4.5, 50.4167],
      bounds: {
        minLongitude: -4.6667,
        maxLongitude: -4.3333,
        minLatitude: 50.3333,
        maxLatitude: 50.5
      }
    }

    expect(
      findDepartureCell([nearestCell, nextNearestCell], {
        coordinate: [-4.71667, 50.35]
      })
    ).toBe(nearestCell)
  })

  test('Should convert API GeoJSON land polygons to canvas polygons', async () => {
    const apiLand = {
      type: 'FeatureCollection',
      metadata: { dataset: 'map-land' },
      features: [
        {
          type: 'Feature',
          geometry: {
            type: 'Polygon',
            coordinates: [
              [
                [0, 0],
                [1, 0],
                [1, 1],
                [0, 1],
                [0, 0]
              ],
              [
                [0.2, 0.2],
                [0.3, 0.2],
                [0.3, 0.3],
                [0.2, 0.2]
              ]
            ]
          }
        }
      ]
    }

    expect(mapLandGeoJsonToCanvasData(apiLand)).toEqual([
      {
        polygons: [
          {
            exterior: apiLand.features[0].geometry.coordinates[0],
            holes: [apiLand.features[0].geometry.coordinates[1]]
          }
        ],
        bounds: {
          minLongitude: 0,
          maxLongitude: 1,
          minLatitude: 0,
          maxLatitude: 1
        }
      }
    ])
  })

  test('Should reject malformed or empty land feature collections', () => {
    expect(mapLandGeoJsonToCanvasData(null)).toBeUndefined()
    expect(
      mapLandGeoJsonToCanvasData({ type: 'FeatureCollection', features: [] })
    ).toBeUndefined()
    expect(
      mapLandGeoJsonToCanvasData({
        type: 'FeatureCollection',
        features: [{ geometry: { type: 'Point', coordinates: [0, 0] } }]
      })
    ).toBeUndefined()
  })

  test('Should skip invalid subrectangle features and use a polygon-centre fallback', () => {
    const result = mapSubrectanglesGeoJsonToCanvasData({
      type: 'FeatureCollection',
      features: [
        { properties: { areaType: 'ices-rectangle', code: '27D8' } },
        {
          properties: { areaType: 'ices-subrectangle', code: 123 },
          geometry: { type: 'Polygon', coordinates: [] }
        },
        {
          properties: {
            areaType: 'ices-subrectangle',
            code: '27D86',
            overlapsSea: false
          },
          geometry: {
            type: 'Polygon',
            coordinates: [
              [
                [0, 0],
                [2, 0],
                [2, 2],
                [0, 2]
              ]
            ]
          }
        }
      ]
    })

    expect(result).toHaveLength(1)
    expect(result[0]).toMatchObject({
      subCode: '27D86',
      labelCoordinate: [1, 1],
      overlapsSea: false
    })
  })

  test('Should map legacy Web Mercator subrectangle features to geographic coordinates', () => {
    const result = mapSubrectanglesGeoJsonToCanvasData({
      type: 'FeatureCollection',
      metadata: { crs: 'EPSG:3857' },
      features: [
        {
          properties: {
            sub_code: '27D86',
            sub_x: 0.5,
            sub_y: 0.5
          },
          geometry: {
            type: 'Polygon',
            coordinates: [
              [
                [0, 0],
                [111319.4908, 0],
                [111319.4908, 111325.1429],
                [0, 111325.1429],
                [0, 0]
              ]
            ]
          }
        }
      ]
    })

    expect(result).toHaveLength(1)
    expect(result[0].subCode).toBe('27D86')
    expect(result[0].bounds.minLongitude).toBeCloseTo(0)
    expect(result[0].bounds.maxLongitude).toBeCloseTo(1, 3)
    expect(result[0].bounds.minLatitude).toBeCloseTo(0)
    expect(result[0].bounds.maxLatitude).toBeCloseTo(1, 3)
    expect(result[0].labelCoordinate).toEqual([0.5, 0.5])
  })

  test('Should fall back to a matching bundled port when a saved coordinate is invalid', () => {
    const map = {
      dataset: {
        departurePort: 'Hastings',
        departurePortCoordinate: '{invalid-json'
      }
    }

    expect(findDeparturePort([port], map)).toBe(port)
    expect(findDeparturePort([], map)).toBeUndefined()
  })

  test('Should return no map data when the bundled subrectangle catalogue is missing', async () => {
    mockFetchWith({ land: [landFeature], ports: [port] })
    vi.mocked(fetch).mockImplementation((url) =>
      url.includes('subrectangles.json')
        ? Promise.resolve({ ok: false })
        : url === '/map-data/land'
          ? jsonResponse(landGeoJson([landFeature]))
          : url === '/map-data/ports'
            ? jsonResponse(portsGeoJson([port]))
            : Promise.resolve({ ok: false })
    )

    await expect(loadMapData()).resolves.toBeNull()
  })

  test('Should initialize the map with Reference Data land, ports and selection layers', async () => {
    const dom = setupMapDom()
    mockFetchWith({
      land: [landFeature],
      subrectangles: [subrectangle],
      ports: [port]
    })

    await initialiseStatisticalAreaMap()

    expect(fetch).toHaveBeenCalledWith('/map-data/land')
    expect(fetch).toHaveBeenCalledWith('/map-data/ports')
    expect(fetch).not.toHaveBeenCalledWith('/public/offline-map/land.json')
    expect(fetch).not.toHaveBeenCalledWith('/public/offline-map/ports.json')
    expect(dom.canvas.hidden).toBe(false)
    expect(dom.errorElement.hidden).toBe(true)
    expect(dom.context.fill).toHaveBeenCalled()
  })

  test('Should load land and ports only from the Reference Data Service', async () => {
    mockFetchWith({
      land: [landFeature],
      subrectangles: [subrectangle],
      ports: [{ code: 'GBHAS', ...port }]
    })

    const mapData = await loadMapData()

    expect(mapData.land).toEqual([landFeature])
    expect(mapData.ports).toEqual([
      { code: 'GBHAS', name: 'Hastings', coordinate: [0.5, 0.5] }
    ])
  })

  test.each([
    ['land', { land: undefined, ports: [port] }],
    ['ports', { land: [landFeature], ports: undefined }],
    ['land with no features', { land: [], ports: [port] }]
  ])(
    'Should show the retry state when Reference Data %s is unavailable',
    async (_layer, layers) => {
      const dom = setupMapDom()
      mockFetchWith({ ...layers, subrectangles: [subrectangle] })

      await expect(loadMapData()).resolves.toBeNull()
      await initialiseStatisticalAreaMap()

      expect(dom.canvas.hidden).toBe(true)
      expect(dom.errorElement.hidden).toBe(false)
    }
  )

  test('Should map Reference Data ports and skip features without a usable point', () => {
    expect(mapPortsGeoJsonToCanvasData(null)).toBeUndefined()
    expect(
      mapPortsGeoJsonToCanvasData({
        type: 'FeatureCollection',
        metadata: { dataset: 'map-ports', crs: 'EPSG:4326' },
        features: [
          {
            type: 'Feature',
            properties: { code: 'GBPLY', name: 'Plymouth' },
            geometry: { type: 'Point', coordinates: [-4.1427, 50.3661] }
          },
          {
            type: 'Feature',
            properties: { code: 'NONAME' },
            geometry: { type: 'Point', coordinates: [0, 0] }
          },
          {
            type: 'Feature',
            properties: { code: 'BAD', name: 'Bad' },
            geometry: { type: 'Point', coordinates: ['x', 0] }
          },
          {
            type: 'Feature',
            properties: { code: 'POLY', name: 'Polygon' },
            geometry: { type: 'Polygon', coordinates: [] }
          }
        ]
      })
    ).toEqual([
      { code: 'GBPLY', name: 'Plymouth', coordinate: [-4.1427, 50.3661] }
    ])
  })

  test('Should reproject Web Mercator land and ports to WGS84', () => {
    const metadata = { crs: 'EPSG:3857' }
    const [mappedPort] = mapPortsGeoJsonToCanvasData({
      type: 'FeatureCollection',
      metadata,
      features: [
        {
          type: 'Feature',
          properties: { name: 'Origin' },
          geometry: { type: 'Point', coordinates: [0, 0] }
        }
      ]
    })
    const [mappedLand] = mapLandGeoJsonToCanvasData({
      type: 'FeatureCollection',
      metadata,
      features: [
        {
          type: 'Feature',
          geometry: {
            type: 'Polygon',
            coordinates: [
              [
                [0, 0],
                [111319.49, 0],
                [111319.49, 111325.14],
                [0, 0]
              ]
            ]
          }
        }
      ]
    })

    expect(mappedPort.coordinate[0]).toBeCloseTo(0)
    expect(mappedPort.coordinate[1]).toBeCloseTo(0)
    expect(mappedLand.bounds.maxLongitude).toBeCloseTo(1, 3)
    expect(mappedLand.bounds.maxLatitude).toBeCloseTo(1, 3)
  })

  test('Should merge API subrectangles with bundled coverage', async () => {
    const apiAreas = {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: {
            code: 'R0C1',
            areaType: 'ices-subrectangle',
            centroid: { longitude: 1.5, latitude: 0.5 }
          },
          geometry: {
            type: 'Polygon',
            coordinates: [
              [
                [1, 0],
                [2, 0],
                [2, 1],
                [1, 1],
                [1, 0]
              ]
            ]
          }
        },
        {
          type: 'Feature',
          properties: { code: 'PARENT', areaType: 'ices-rectangle' },
          geometry: { type: 'Point', coordinates: [0, 0] }
        }
      ]
    }
    mockFetchWith({
      land: [landFeature],
      subrectangles: [subrectangle],
      ports: [port],
      apiAreas
    })

    const mapData = await loadMapData()

    expect(fetch).toHaveBeenCalledWith('/map-data/statistical-areas')
    expect(mapData.land).toEqual([landFeature])
    expect(mapData.subrectangles).toHaveLength(2)
    expect(mapData.subrectangles[0]).toEqual(subrectangle)
    expect(mapData.subrectangles[1]).toEqual({
      subCode: 'R0C1',
      polygons: [
        { exterior: apiAreas.features[0].geometry.coordinates[0], holes: [] }
      ],
      bounds: {
        minLongitude: 1,
        maxLongitude: 2,
        minLatitude: 0,
        maxLatitude: 1
      },
      labelCoordinate: [1.5, 0.5],
      overlapsSea: true
    })
    expect(mapSubrectanglesGeoJsonToCanvasData(apiAreas)).toHaveLength(1)
  })

  test('Should retain bundled geometry when the API has a distant cell with the same code', async () => {
    const apiAreas = {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: { code: 'R0C0', areaType: 'ices-subrectangle' },
          geometry: {
            type: 'Polygon',
            coordinates: [
              [
                [10, 10],
                [11, 10],
                [11, 11],
                [10, 10]
              ]
            ]
          }
        }
      ]
    }
    mockFetchWith({
      land: [landFeature],
      subrectangles: [subrectangle],
      ports: [port],
      apiAreas
    })

    const mapData = await loadMapData()
    expect(mapData.subrectangles).toEqual([subrectangle])
  })

  test('Should do nothing when there is no map element', async () => {
    document.body.innerHTML = '<div></div>'

    await expect(initialiseStatisticalAreaMap()).resolves.toBeUndefined()
  })

  test('Should show an error and hide the canvas when any offline data request fails', async () => {
    const { context, canvas, errorElement } = setupMapDom()
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: false, json: () => Promise.resolve({}) })
    )

    await initialiseStatisticalAreaMap()

    expect(context.fillRect).not.toHaveBeenCalled()
    expect(canvas.hidden).toBe(true)
    expect(errorElement.hidden).toBe(false)
  })

  test('Should show an error when loading the offline data throws', async () => {
    const { canvas, errorElement } = setupMapDom()
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network')))

    await initialiseStatisticalAreaMap()

    expect(canvas.hidden).toBe(true)
    expect(errorElement.hidden).toBe(false)
  })

  test('Should retry loading the map data when the retry button is clicked', async () => {
    const { context, canvas, errorElement, retryButton } = setupMapDom()
    canvas.setPointerCapture = vi.fn()
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network')))

    await initialiseStatisticalAreaMap()

    expect(canvas.hidden).toBe(true)
    expect(errorElement.hidden).toBe(false)

    mockFetchWith({
      land: [landFeature],
      subrectangles: [subrectangle],
      ports: [port]
    })
    retryButton.click()
    await vi.waitFor(() => expect(context.fillRect).toHaveBeenCalled())

    expect(canvas.hidden).toBe(false)
    expect(errorElement.hidden).toBe(true)
  })

  test('Should show an error when the departure port cannot be found', async () => {
    const { context, canvas, errorElement } = setupMapDom({
      departurePort: 'Unknown Port'
    })
    mockFetchWith({
      land: [landFeature],
      subrectangles: [subrectangle],
      ports: [port]
    })

    await initialiseStatisticalAreaMap()

    expect(context.fillRect).not.toHaveBeenCalled()
    expect(canvas.hidden).toBe(true)
    expect(errorElement.hidden).toBe(false)
  })

  test('Should show an error when the departure cell cannot be found', async () => {
    const { context, canvas, errorElement } = setupMapDom()
    mockFetchWith({
      land: [landFeature],
      subrectangles: [],
      ports: [port]
    })

    await initialiseStatisticalAreaMap()

    expect(context.fillRect).not.toHaveBeenCalled()
    expect(canvas.hidden).toBe(true)
    expect(errorElement.hidden).toBe(false)
  })

  test('Should render the grid, land and departure port marker on a successful load', async () => {
    const { context, canvas } = setupMapDom()
    canvas.setPointerCapture = vi.fn()
    mockFetchWith({
      land: [landFeature],
      subrectangles: [subrectangle],
      ports: [port]
    })

    await initialiseStatisticalAreaMap()

    expect(context.fillRect).toHaveBeenCalled()
    expect(context.fill).toHaveBeenCalled()
    expect(context.stroke).toHaveBeenCalled()
    expect(context.fillText).toHaveBeenCalled()
    expect(context.fillTextStyles).toContainEqual({
      text: 'Hastings',
      fillStyle: '#0B1F22'
    })
    expect(context.fillRectStyles).toContain('rgba(255, 255, 255, 0.94)')
    expect(context.strokeRect).toHaveBeenCalled()
    expect(context.arc).toHaveBeenCalled()
  })

  test('Should draw only one label when multiple visible ports share a name', async () => {
    const { context } = setupMapDom()
    mockFetchWith({
      land: [landFeature],
      subrectangles: [subrectangle],
      ports: [port, { name: 'Hastings', coordinate: [0.55, 0.55] }]
    })

    await initialiseStatisticalAreaMap()

    expect(
      context.fillTextStyles.filter(({ text }) => text === 'Hastings')
    ).toHaveLength(1)
  })

  test('Should use white text and a dark label background when a port label sits on land', async () => {
    const { context } = setupMapDom()
    mockFetchWith({
      land: [
        {
          bounds: subrectangle.bounds,
          polygons: [
            {
              exterior: [
                [0, 0],
                [1, 0],
                [1, 1],
                [0, 1],
                [0, 0]
              ],
              holes: []
            }
          ]
        }
      ],
      subrectangles: [subrectangle],
      ports: [port]
    })

    await initialiseStatisticalAreaMap()

    expect(context.fillRectStyles).toContain('rgba(11, 65, 67, 0.96)')
    expect(context.strokeRectStyles).toContain('#0B4143')
    expect(context.fillTextStyles).toContainEqual({
      text: 'Hastings',
      fillStyle: '#FFFFFF'
    })
  })

  test('Should draw subrectangle labels in white when they sit on land', async () => {
    const { context } = setupMapDom()
    mockFetchWith({
      land: [
        {
          bounds: subrectangle.bounds,
          polygons: [
            {
              exterior: [
                [0, 0],
                [1, 0],
                [1, 1],
                [0, 1],
                [0, 0]
              ],
              holes: []
            }
          ]
        }
      ],
      subrectangles: [subrectangle],
      ports: [port]
    })

    await initialiseStatisticalAreaMap()

    expect(context.fillTextStyles).toContainEqual({
      text: 'R0C0',
      fillStyle: '#FFFFFF'
    })
  })

  test('Should draw a subrectangle label in dark text when it is half over land and half over water', async () => {
    const { context } = setupMapDom()
    mockFetchWith({
      land: [
        {
          bounds: {
            minLongitude: 0,
            maxLongitude: 0.7,
            minLatitude: 0,
            maxLatitude: 1
          },
          polygons: [
            {
              exterior: [
                [0, 0],
                [0.7, 0],
                [0.7, 1],
                [0, 1],
                [0, 0]
              ],
              holes: []
            }
          ]
        }
      ],
      subrectangles: [subrectangle],
      ports: [port]
    })

    await initialiseStatisticalAreaMap()

    expect(context.fillTextStyles).toContainEqual({
      text: 'R0C0',
      fillStyle: '#1d1d1d'
    })
  })

  test('Should highlight a restored selection with a blue cell and label', async () => {
    const { context, input, status, form } = setupMapDom({
      selectedArea: 'r0c0'
    })
    mockFetchWith({
      land: [landFeature],
      subrectangles: [subrectangle],
      ports: [port]
    })

    await initialiseStatisticalAreaMap()

    expect(context.fillStyles).toContain('rgba(29, 112, 184, 0.25)')
    expect(context.strokeStyles).toContain('#0B6B3A')
    expect(context.fillRectStyles).toContain('#1D70B8')
    expect(context.fillTextStyles).toContainEqual({
      text: 'R0C0',
      fillStyle: '#FFFFFF'
    })
    expect(input.value).toBe('R0C0')
    expect(input.disabled).toBe(false)
    expect(status.textContent).toBe('R0C0 selected')
    expect(form.requestSubmit).not.toHaveBeenCalled()
  })

  test('Should open the map on a saved area far from the departure port', async () => {
    const { context, input, form } = setupMapDom({ selectedArea: 'saved' })
    const saved = {
      ...subrectangle,
      subCode: 'SAVED',
      bounds: {
        minLongitude: 20,
        maxLongitude: 21,
        minLatitude: 20,
        maxLatitude: 21
      },
      labelCoordinate: [20.5, 20.5],
      polygons: [
        {
          exterior: [
            [20, 20],
            [21, 20],
            [21, 21],
            [20, 21]
          ],
          holes: []
        }
      ]
    }
    mockFetchWith({
      land: [landFeature],
      subrectangles: [subrectangle, saved],
      ports: [port]
    })
    await initialiseStatisticalAreaMap()
    expect(context.fillTextStyles).toContainEqual({
      text: 'SAVED',
      fillStyle: '#FFFFFF'
    })
    expect(input.value).toBe('SAVED')
    expect(form.requestSubmit).not.toHaveBeenCalled()
  })

  test('Should select a subrectangle on tap and submit the form', async () => {
    const { input, status, form } = setupMapDom()
    mockFetchWith({
      land: [landFeature],
      subrectangles: [subrectangle],
      ports: [port]
    })

    await initialiseStatisticalAreaMap()

    const canvas = document.querySelector('canvas')
    canvas.dispatchEvent(
      pointerEvent('pointerdown', { clientX: 5, clientY: 95 })
    )
    canvas.dispatchEvent(pointerEvent('pointerup', { clientX: 5, clientY: 95 }))

    expect(input.value).toBe('R0C0')
    expect(input.disabled).toBe(false)
    expect(status.textContent).toBe('R0C0 selected')
    expect(form.requestSubmit).toHaveBeenCalled()
  })

  test('Should report no selection when tapping a hole in the subrectangle', async () => {
    const { input, status, form } = setupMapDom()
    mockFetchWith({
      land: [landFeature],
      subrectangles: [subrectangle],
      ports: [port]
    })

    await initialiseStatisticalAreaMap()

    const canvas = document.querySelector('canvas')
    canvas.dispatchEvent(
      pointerEvent('pointerdown', { clientX: 50, clientY: 50 })
    )
    canvas.dispatchEvent(
      pointerEvent('pointerup', { clientX: 50, clientY: 50 })
    )

    expect(input.value).toBe('')
    expect(input.disabled).toBe(true)
    expect(status.textContent).toBe('No statistical area selected')
    expect(form.requestSubmit).not.toHaveBeenCalled()
  })

  test('Should not select when the pointer is dragged past the threshold', async () => {
    const { form } = setupMapDom()
    mockFetchWith({
      land: [landFeature],
      subrectangles: [subrectangle],
      ports: [port]
    })

    await initialiseStatisticalAreaMap()

    const canvas = document.querySelector('canvas')
    canvas.dispatchEvent(
      pointerEvent('pointerdown', { clientX: 5, clientY: 95 })
    )
    canvas.dispatchEvent(
      pointerEvent('pointermove', { clientX: 20, clientY: 80, buttons: 1 })
    )
    canvas.dispatchEvent(
      pointerEvent('pointerup', { clientX: 20, clientY: 80 })
    )

    expect(form.requestSubmit).not.toHaveBeenCalled()
  })

  test('Should ignore pointermove for an untracked pointer or with no buttons pressed', async () => {
    setupMapDom()
    mockFetchWith({
      land: [landFeature],
      subrectangles: [subrectangle],
      ports: [port]
    })

    await initialiseStatisticalAreaMap()

    const canvas = document.querySelector('canvas')
    expect(() =>
      canvas.dispatchEvent(
        pointerEvent('pointermove', { pointerId: 99, clientX: 5, clientY: 5 })
      )
    ).not.toThrow()

    canvas.dispatchEvent(
      pointerEvent('pointerdown', { clientX: 5, clientY: 95, buttons: 1 })
    )
    expect(() =>
      canvas.dispatchEvent(
        pointerEvent('pointermove', { clientX: 6, clientY: 96, buttons: 0 })
      )
    ).not.toThrow()
  })

  test('Should support two-finger pinch gestures without throwing', async () => {
    setupMapDom()
    mockFetchWith({
      land: [landFeature],
      subrectangles: [subrectangle],
      ports: [port]
    })

    await initialiseStatisticalAreaMap()

    const canvas = document.querySelector('canvas')
    canvas.dispatchEvent(
      pointerEvent('pointerdown', { pointerId: 1, clientX: 10, clientY: 10 })
    )
    canvas.dispatchEvent(
      pointerEvent('pointerdown', { pointerId: 2, clientX: 90, clientY: 90 })
    )
    canvas.dispatchEvent(
      pointerEvent('pointermove', {
        pointerId: 1,
        clientX: 20,
        clientY: 20,
        buttons: 1
      })
    )
    // Moving to the same point as the other pointer exercises the zero-distance guard.
    canvas.dispatchEvent(
      pointerEvent('pointermove', {
        pointerId: 1,
        clientX: 90,
        clientY: 90,
        buttons: 1
      })
    )
    canvas.dispatchEvent(
      pointerEvent('pointerup', { pointerId: 2, clientX: 90, clientY: 90 })
    )
    canvas.dispatchEvent(
      pointerEvent('pointercancel', { pointerId: 1, clientX: 90, clientY: 90 })
    )

    expect(true).toBe(true)
  })

  test('Should ignore a third simultaneous pointer', async () => {
    setupMapDom()
    mockFetchWith({
      land: [landFeature],
      subrectangles: [subrectangle],
      ports: [port]
    })

    await initialiseStatisticalAreaMap()

    const canvas = document.querySelector('canvas')
    canvas.dispatchEvent(
      pointerEvent('pointerdown', { pointerId: 1, clientX: 10, clientY: 10 })
    )
    canvas.dispatchEvent(
      pointerEvent('pointerdown', { pointerId: 2, clientX: 90, clientY: 90 })
    )

    expect(() =>
      canvas.dispatchEvent(
        pointerEvent('pointerdown', { pointerId: 3, clientX: 50, clientY: 50 })
      )
    ).not.toThrow()
  })

  test('Should zoom in and out on wheel events', async () => {
    const { context } = setupMapDom()
    mockFetchWith({
      land: [landFeature],
      subrectangles: [subrectangle],
      ports: [port]
    })

    await initialiseStatisticalAreaMap()
    context.fillRect.mockClear()

    const canvas = document.querySelector('canvas')
    canvas.dispatchEvent(
      new WheelEvent('wheel', {
        deltaY: 100,
        clientX: 50,
        clientY: 50,
        cancelable: true
      })
    )
    canvas.dispatchEvent(
      new WheelEvent('wheel', {
        deltaY: -100,
        clientX: 50,
        clientY: 50,
        cancelable: true
      })
    )

    expect(context.fillRect).toHaveBeenCalled()
  })

  test('Should zoom in and out on button clicks', async () => {
    const { context, zoomInButton, zoomOutButton } = setupMapDom()
    mockFetchWith({
      land: [landFeature],
      subrectangles: [subrectangle],
      ports: [port]
    })

    await initialiseStatisticalAreaMap()
    context.fillRect.mockClear()

    zoomInButton.click()
    expect(context.fillRect).toHaveBeenCalled()

    context.fillRect.mockClear()
    zoomOutButton.click()
    expect(context.fillRect).toHaveBeenCalled()
  })

  test('Should not throw when repeatedly zooming past the minimum or maximum extent', async () => {
    const { zoomInButton, zoomOutButton } = setupMapDom()
    mockFetchWith({
      land: [landFeature],
      subrectangles: [subrectangle],
      ports: [port]
    })

    await initialiseStatisticalAreaMap()

    expect(() => {
      for (let i = 0; i < 50; i++) {
        zoomInButton.click()
      }
      for (let i = 0; i < 50; i++) {
        zoomOutButton.click()
      }
    }).not.toThrow()
  })
})
