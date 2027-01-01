// @ts-nocheck
// Status display mapping only (label + govukTag colour) — routing lives in journey/records.js.
function stryNS_9fa48() {
  var g = typeof globalThis === 'object' && globalThis && globalThis.Math === Math && globalThis || new Function("return this")();
  var ns = g.__stryker__ || (g.__stryker__ = {});
  if (ns.activeMutant === undefined && g.process && g.process.env && g.process.env.__STRYKER_ACTIVE_MUTANT__) {
    ns.activeMutant = g.process.env.__STRYKER_ACTIVE_MUTANT__;
  }
  function retrieveNS() {
    return ns;
  }
  stryNS_9fa48 = retrieveNS;
  return retrieveNS();
}
stryNS_9fa48();
function stryCov_9fa48() {
  var ns = stryNS_9fa48();
  var cov = ns.mutantCoverage || (ns.mutantCoverage = {
    static: {},
    perTest: {}
  });
  function cover() {
    var c = cov.static;
    if (ns.currentTestId) {
      c = cov.perTest[ns.currentTestId] = cov.perTest[ns.currentTestId] || {};
    }
    var a = arguments;
    for (var i = 0; i < a.length; i++) {
      c[a[i]] = (c[a[i]] || 0) + 1;
    }
  }
  stryCov_9fa48 = cover;
  cover.apply(null, arguments);
}
function stryMutAct_9fa48(id) {
  var ns = stryNS_9fa48();
  function isActive(id) {
    if (ns.activeMutant === id) {
      if (ns.hitCount !== void 0 && ++ns.hitCount > ns.hitLimit) {
        throw new Error('Stryker: Hit count limit reached (' + ns.hitCount + ')');
      }
      return true;
    }
    return false;
  }
  stryMutAct_9fa48 = isActive;
  return isActive(id);
}
import { t } from '#/server/common/helpers/i18n/translator.js';
const GREY_TAG_CLASSES = stryMutAct_9fa48("322") ? "" : (stryCov_9fa48("322"), 'govuk-tag--grey');
const STATUS_KEYS = stryMutAct_9fa48("323") ? {} : (stryCov_9fa48("323"), {
  submitted: stryMutAct_9fa48("324") ? "" : (stryCov_9fa48("324"), 'records.status.submitted'),
  amended: stryMutAct_9fa48("325") ? "" : (stryCov_9fa48("325"), 'records.status.amended'),
  draft: stryMutAct_9fa48("326") ? "" : (stryCov_9fa48("326"), 'records.status.draft'),
  unsent: stryMutAct_9fa48("327") ? "" : (stryCov_9fa48("327"), 'records.status.unsent'),
  late: stryMutAct_9fa48("328") ? "" : (stryCov_9fa48("328"), 'records.status.late'),
  complete: stryMutAct_9fa48("329") ? "" : (stryCov_9fa48("329"), 'records.status.complete'),
  unknown: stryMutAct_9fa48("330") ? "" : (stryCov_9fa48("330"), 'records.status.unknown')
});
const DISPLAY_STATUS_KEYS = stryMutAct_9fa48("331") ? {} : (stryCov_9fa48("331"), {
  Amended: STATUS_KEYS.amended,
  Complete: STATUS_KEYS.complete,
  Draft: STATUS_KEYS.draft,
  Late: STATUS_KEYS.late,
  Submitted: STATUS_KEYS.submitted,
  Unsent: STATUS_KEYS.unsent,
  Unknown: STATUS_KEYS.unknown
});
const STATUS_DISPLAY = stryMutAct_9fa48("332") ? {} : (stryCov_9fa48("332"), {
  submitted: stryMutAct_9fa48("333") ? {} : (stryCov_9fa48("333"), {
    text: stryMutAct_9fa48("334") ? () => undefined : (stryCov_9fa48("334"), () => t(STATUS_KEYS.submitted)),
    tagClasses: stryMutAct_9fa48("335") ? "" : (stryCov_9fa48("335"), 'govuk-tag--green')
  }),
  amended: stryMutAct_9fa48("336") ? {} : (stryCov_9fa48("336"), {
    text: stryMutAct_9fa48("337") ? () => undefined : (stryCov_9fa48("337"), () => t(STATUS_KEYS.amended)),
    tagClasses: stryMutAct_9fa48("338") ? "" : (stryCov_9fa48("338"), 'govuk-tag--blue')
  }),
  draft: stryMutAct_9fa48("339") ? {} : (stryCov_9fa48("339"), {
    text: stryMutAct_9fa48("340") ? () => undefined : (stryCov_9fa48("340"), () => t(STATUS_KEYS.draft)),
    tagClasses: GREY_TAG_CLASSES
  }),
  unsent: stryMutAct_9fa48("341") ? {} : (stryCov_9fa48("341"), {
    text: stryMutAct_9fa48("342") ? () => undefined : (stryCov_9fa48("342"), () => t(STATUS_KEYS.unsent)),
    tagClasses: stryMutAct_9fa48("343") ? "" : (stryCov_9fa48("343"), 'govuk-tag--yellow')
  }),
  late: stryMutAct_9fa48("344") ? {} : (stryCov_9fa48("344"), {
    text: stryMutAct_9fa48("345") ? () => undefined : (stryCov_9fa48("345"), () => t(STATUS_KEYS.late)),
    tagClasses: stryMutAct_9fa48("346") ? "" : (stryCov_9fa48("346"), 'govuk-tag--pink')
  }),
  complete: stryMutAct_9fa48("347") ? {} : (stryCov_9fa48("347"), {
    text: stryMutAct_9fa48("348") ? () => undefined : (stryCov_9fa48("348"), () => t(STATUS_KEYS.complete)),
    tagClasses: GREY_TAG_CLASSES
  })
});
const UNKNOWN_STATUS_DISPLAY = stryMutAct_9fa48("349") ? {} : (stryCov_9fa48("349"), {
  text: stryMutAct_9fa48("350") ? () => undefined : (stryCov_9fa48("350"), () => t(STATUS_KEYS.unknown)),
  tagClasses: GREY_TAG_CLASSES
});

/**
 * Resolves the govukTag text/colour for a record status. Falls back to a
 * neutral, safe display for any unrecognised status.
 */
export function getStatusDisplay(status) {
  if (stryMutAct_9fa48("351")) {
    {}
  } else {
    stryCov_9fa48("351");
    const display = stryMutAct_9fa48("352") ? STATUS_DISPLAY[status] && UNKNOWN_STATUS_DISPLAY : (stryCov_9fa48("352"), STATUS_DISPLAY[status] ?? UNKNOWN_STATUS_DISPLAY);
    return stryMutAct_9fa48("353") ? {} : (stryCov_9fa48("353"), {
      ...display,
      text: display.text()
    });
  }
}

/**
 * Resolves the language-independent status (e.g. 'submitted') for a record,
 * so tag colours never depend on the translated label.
 */
export function getRecordStatus(record) {
  if (stryMutAct_9fa48("354")) {
    {}
  } else {
    stryCov_9fa48("354");
    if (stryMutAct_9fa48("357") ? record.status !== 'DRAFT' : stryMutAct_9fa48("356") ? false : stryMutAct_9fa48("355") ? true : (stryCov_9fa48("355", "356", "357"), record.status === (stryMutAct_9fa48("358") ? "" : (stryCov_9fa48("358"), 'DRAFT')))) {
      if (stryMutAct_9fa48("359")) {
        {}
      } else {
        stryCov_9fa48("359");
        return stryMutAct_9fa48("360") ? "" : (stryCov_9fa48("360"), 'draft');
      }
    }
    if (stryMutAct_9fa48("363") ? record.status === 'SUBMITTED' || record.displayStatus !== 'Late' : stryMutAct_9fa48("362") ? false : stryMutAct_9fa48("361") ? true : (stryCov_9fa48("361", "362", "363"), (stryMutAct_9fa48("365") ? record.status !== 'SUBMITTED' : stryMutAct_9fa48("364") ? true : (stryCov_9fa48("364", "365"), record.status === (stryMutAct_9fa48("366") ? "" : (stryCov_9fa48("366"), 'SUBMITTED')))) && (stryMutAct_9fa48("368") ? record.displayStatus === 'Late' : stryMutAct_9fa48("367") ? true : (stryCov_9fa48("367", "368"), record.displayStatus !== (stryMutAct_9fa48("369") ? "" : (stryCov_9fa48("369"), 'Late')))))) {
      if (stryMutAct_9fa48("370")) {
        {}
      } else {
        stryCov_9fa48("370");
        return (stryMutAct_9fa48("374") ? record.numberOfSubmissions <= 1 : stryMutAct_9fa48("373") ? record.numberOfSubmissions >= 1 : stryMutAct_9fa48("372") ? false : stryMutAct_9fa48("371") ? true : (stryCov_9fa48("371", "372", "373", "374"), record.numberOfSubmissions > 1)) ? stryMutAct_9fa48("375") ? "" : (stryCov_9fa48("375"), 'amended') : stryMutAct_9fa48("376") ? "" : (stryCov_9fa48("376"), 'submitted');
      }
    }
    return DISPLAY_STATUS_KEYS[record.displayStatus] ? stryMutAct_9fa48("377") ? record.displayStatus.toUpperCase() : (stryCov_9fa48("377"), record.displayStatus.toLowerCase()) : undefined;
  }
}
export function getRecordDisplayStatus(record) {
  if (stryMutAct_9fa48("378")) {
    {}
  } else {
    stryCov_9fa48("378");
    const status = getRecordStatus(record);
    return status ? t(STATUS_KEYS[status]) : record.displayStatus;
  }
}