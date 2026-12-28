export function initialiseCatchSubmission() {
  const form = document.querySelector('[data-catch-submission-form]')
  const button = form?.querySelector('button[type="submit"]')
  const status = form?.querySelector('[data-catch-submission-status]')
  if (!form || !button || !status) {
    return
  }

  let submitting = false
  form.addEventListener('submit', (event) => {
    if (submitting) {
      event.preventDefault()
      return
    }
    if (event.defaultPrevented) {
      return
    }
    submitting = true
    button.disabled = true
    status.hidden = false
  })

  window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
      submitting = false
      button.disabled = false
      status.hidden = true
    }
  })
}
