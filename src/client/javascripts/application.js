import {
  createAll,
  Button,
  Checkboxes,
  ErrorSummary,
  PasswordInput,
  Radios,
  SkipLink
} from 'govuk-frontend'
import { initialiseStatisticalAreaMap } from './modules/statistical-area-map.js'
import { initialiseStatisticalAreaSearch } from './modules/statistical-area-search.js'
import { initialisePortSearch } from './modules/port-search.js'
import { initialiseSpeciesSearch } from './modules/species-search.js'
import { initialiseClearInputErrors } from './clear-input-error.js'
import { initialisePointerFocus } from './pointer-focus.js'

import { initSpeciesWeightToggle } from './species-weight-toggle.js'
import { initialiseGuidancePrintButton } from './guidance-print.js'
import { initialiseCatchSubmission } from './catch-submission.js'

createAll(Button)
createAll(Checkboxes)
createAll(ErrorSummary)
createAll(PasswordInput)
createAll(Radios)
createAll(SkipLink)
initialisePointerFocus()
initSpeciesWeightToggle()
initialiseGuidancePrintButton()
initialiseCatchSubmission()
initialiseSpeciesSearch()
await initialiseStatisticalAreaMap()
await initialiseStatisticalAreaSearch()
initialisePortSearch()
initialiseClearInputErrors()
