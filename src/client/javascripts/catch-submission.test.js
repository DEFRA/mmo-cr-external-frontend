// @vitest-environment jsdom
import { initialiseCatchSubmission } from './catch-submission.js'

describe('#initialiseCatchSubmission', () => {
  test('disables the button, announces progress and prevents repeated submissions', () => {
    document.body.innerHTML = `
      <form data-catch-submission-form>
        <input type="hidden" name="submissionKey" value="key">
        <button type="submit">Accept and submit trip details</button>
        <p role="status" hidden data-catch-submission-status>Submitting your catch record...</p>
      </form>
    `
    initialiseCatchSubmission()
    const form = document.querySelector('form')
    const button = form.querySelector('button')
    const status = form.querySelector('[role="status"]')
    const first = new Event('submit', { cancelable: true })
    const second = new Event('submit', { cancelable: true })

    expect(form.dispatchEvent(first)).toBe(true)
    expect(button.disabled).toBe(true)
    expect(status.hidden).toBe(false)
    expect(form.querySelector('input').disabled).toBe(false)
    expect(form.dispatchEvent(second)).toBe(false)

    window.dispatchEvent(new Event('pageshow'))
    expect(button.disabled).toBe(true)
    expect(status.hidden).toBe(false)

    const pageshow = new Event('pageshow')
    Object.defineProperty(pageshow, 'persisted', { value: true })
    window.dispatchEvent(pageshow)
    expect(button.disabled).toBe(false)
    expect(status.hidden).toBe(true)
    expect(form.dispatchEvent(new Event('submit', { cancelable: true }))).toBe(
      true
    )
  })

  test('does not disable a submission that was already cancelled', () => {
    document.body.innerHTML = `
      <form data-catch-submission-form>
        <button type="submit">Submit</button>
        <p role="status" hidden data-catch-submission-status>Submitting</p>
      </form>
    `
    const form = document.querySelector('form')
    form.addEventListener('submit', (event) => event.preventDefault())
    initialiseCatchSubmission()
    form.dispatchEvent(new Event('submit', { cancelable: true }))

    expect(form.querySelector('button').disabled).toBe(false)
    expect(form.querySelector('[role="status"]').hidden).toBe(true)
  })

  test.each([
    '',
    '<form data-catch-submission-form><p data-catch-submission-status></p></form>',
    '<form data-catch-submission-form><button type="submit">Submit</button></form>'
  ])('does not initialise without the complete submission form', (html) => {
    document.body.innerHTML = html
    expect(() => initialiseCatchSubmission()).not.toThrow()
  })
})
