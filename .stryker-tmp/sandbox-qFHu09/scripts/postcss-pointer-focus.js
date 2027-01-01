// @ts-nocheck
export const pointerFocusClass = 'app-pointer-focus'

const focusPattern = /(:focus|\.autocomplete__input--focused)(?![-\w])/g
const pointerFocusGuard = `:where(:active, :not(.${pointerFocusClass} *))`

// Focus styles keep showing for keyboard users and while the mouse button is
// held down, but are hidden once a mouse/touch user releases the pointer.
// :where() adds no specificity, so the existing cascade is unchanged.
export function scopeFocusSelector(selector) {
  return selector.replace(focusPattern, `$1${pointerFocusGuard}`)
}

export function postcssPointerFocus() {
  return {
    postcssPlugin: 'postcss-pointer-focus',
    Rule(rule) {
      if (rule.selector.includes(pointerFocusGuard)) {
        return
      }
      const scoped = scopeFocusSelector(rule.selector)
      if (scoped !== rule.selector) {
        rule.selector = scoped
      }
    }
  }
}
postcssPointerFocus.postcss = true
