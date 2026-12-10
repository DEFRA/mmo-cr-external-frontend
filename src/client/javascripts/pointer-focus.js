const pointerFocusClass = 'app-pointer-focus'

const modifierKeys = new Set(['Alt', 'Control', 'Meta', 'Shift'])

const textEntryInputTypes = new Set([
  'date',
  'email',
  'number',
  'password',
  'search',
  'tel',
  'text',
  'url'
])

function isTextEntry(element) {
  if (!element) {
    return false
  }
  if (element.isContentEditable || element.tagName === 'TEXTAREA') {
    return true
  }
  return (
    element.tagName === 'INPUT' &&
    textEntryInputTypes.has((element.type || 'text').toLowerCase())
  )
}

export function initialisePointerFocus() {
  const root = document.documentElement

  document.addEventListener(
    'pointerdown',
    () => root.classList.add(pointerFocusClass),
    true
  )

  // Typing into a field the user clicked on keeps the focus style hidden;
  // keyboard navigation brings it back.
  document.addEventListener(
    'keydown',
    (event) => {
      if (
        modifierKeys.has(event.key) ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey
      ) {
        return
      }
      if (event.key === 'Tab' || !isTextEntry(event.target)) {
        root.classList.remove(pointerFocusClass)
      }
    },
    true
  )
}
