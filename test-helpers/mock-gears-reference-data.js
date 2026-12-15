import { getData } from '#/server/common/data/get-data.js'

const catalogue = getData('gearCatalogue')
const measurements = [
  ...new Map(
    catalogue
      .flatMap((gear) => gear.measurements || [])
      .map((measurement) => [measurement.id, measurement])
  ).values()
].map((measurement, index) => ({
  id: measurement.id,
  code: measurement.id.toUpperCase(),
  label: measurement.label,
  kind: 'number',
  unit: null,
  minimumValue: 0,
  maximumValue: null,
  index
}))
const gears = catalogue.map((gear) => ({
  id: gear.id,
  code: gear.code || gear.id.toUpperCase(),
  name: gear.label,
  category: { id: 'test-category', code: 'TEST', name: 'Fishing gear' },
  pairFishing: false,
  requiredMeasurementIds: [],
  variableMeasurementIds: (gear.measurements || []).map(({ id }) => id)
}))

function canonicalGears(fixedMeasurementIds) {
  return gears.map((gear) => ({
    id: gear.id,
    code: gear.code,
    name: gear.name,
    categoryId: gear.category.id,
    pairFishing: gear.pairFishing,
    applicableCharacteristics: gear.variableMeasurementIds.map((id) => ({
      id: `${gear.id}-${id}`,
      characteristicId: id,
      fixed: fixedMeasurementIds.includes(id),
      required: false
    })),
    active: true
  }))
}

let previousFetch

// `fixedMeasurementIds` marks measurements as fixed in the canonical view.
export function mockGearsReferenceData({ fixedMeasurementIds = [] } = {}) {
  previousFetch = globalThis.fetch
  vi.stubGlobal(
    'fetch',
    vi.fn((url, options) => {
      const parsed = new URL(url)
      if (parsed.pathname === '/api/v1/reference-data/gears') {
        const offset = Number(parsed.searchParams.get('offset'))
        const canonical = parsed.searchParams.get('view') === 'canonical'
        const items = canonical ? canonicalGears(fixedMeasurementIds) : gears
        return Promise.resolve({
          ok: true,
          status: 200,
          headers: {
            get: () =>
              `"gears-test-${canonical ? 'canonical' : 'mobile'}-${offset}"`
          },
          json: async () => ({
            items: items.slice(offset),
            ...(canonical ? {} : { measurements }),
            total: items.length,
            offset,
            limit: 500,
            version: 'test-v1'
          })
        })
      }
      if (parsed.pathname.startsWith('/api/v1/reference-data/gears/')) {
        const gear = gears.find(
          (item) => item.id === parsed.pathname.split('/').at(-1)
        )
        return Promise.resolve({
          ok: Boolean(gear),
          status: gear ? 200 : 404,
          json: async () => gear
        })
      }
      return previousFetch(url, options)
    })
  )
}

export function restoreGearsReferenceDataMock() {
  vi.stubGlobal('fetch', previousFetch)
}
