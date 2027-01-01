// @ts-nocheck
const minimumSearchLength = 2
const maximumResults = 10
const collapsedState = 'false'
const ariaExpandedAttribute = 'aria-expanded'

function readPortNames(dataScript) {
  try {
    return JSON.parse(dataScript?.textContent || '[]')
  } catch {
    return []
  }
}

export function initialisePortSearch() {
  const input = document.querySelector('[data-port-search]')
  if (!input) {
    return
  }

  const minimumLength = Number(input.dataset.minLength) || minimumSearchLength
  const showAllOnFocus = input.dataset.showAllOnFocus !== undefined
  const results = document.querySelector('[data-port-results]')
  const dataScript = document.querySelector('[data-port-search-data]')

  const portNames = readPortNames(dataScript)

  const selectPort = (name) => {
    input.value = name
    results.hidden = true
    results.replaceChildren()
    input.setAttribute(ariaExpandedAttribute, collapsedState)
  }

  const renderResults = () => {
    const query = input.value.trim().toLowerCase()
    results.replaceChildren()

    if (query.length < minimumLength && !(showAllOnFocus && !query)) {
      results.hidden = true
      input.setAttribute(ariaExpandedAttribute, collapsedState)
      return
    }

    const matches = portNames
      .filter((name) => name.toLowerCase().startsWith(query))
      .slice(0, showAllOnFocus ? portNames.length : maximumResults)

    if (!matches.length) {
      results.hidden = true
      input.setAttribute(ariaExpandedAttribute, collapsedState)
      return
    }

    matches.forEach((name) => {
      const item = document.createElement('li')
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'app-statistical-area-search__option'
      button.role = 'option'
      button.setAttribute('aria-selected', collapsedState)
      button.textContent = name
      button.addEventListener('click', () => selectPort(name))
      item.append(button)
      results.append(item)
    })
    results.hidden = false
    input.setAttribute(ariaExpandedAttribute, 'true')
  }

  input.addEventListener('input', renderResults)
  if (showAllOnFocus) {
    input.addEventListener('focus', renderResults)
    input.addEventListener('click', renderResults)
    document.addEventListener('click', (event) => {
      if (!input.contains(event.target) && !results.contains(event.target)) {
        results.hidden = true
        input.setAttribute(ariaExpandedAttribute, collapsedState)
      }
    })
  }
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      results.hidden = true
      input.setAttribute(ariaExpandedAttribute, collapsedState)
    }
  })
}
