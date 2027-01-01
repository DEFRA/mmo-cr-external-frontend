// @ts-nocheck
// Port codes are a session projection of user favourites in live mode.
// Walkthrough mode stores them only in the session.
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
import { getJourneyState, setJourneyState } from './navigation.js';
import { liveCatchRecords } from './catch-record-service.js';
export function getFavouritePortCodes(request) {
  if (stryMutAct_9fa48("272")) {
    {}
  } else {
    stryCov_9fa48("272");
    return stryMutAct_9fa48("275") ? getJourneyState(request).favouritePorts && [] : stryMutAct_9fa48("274") ? false : stryMutAct_9fa48("273") ? true : (stryCov_9fa48("273", "274", "275"), getJourneyState(request).favouritePorts || (stryMutAct_9fa48("276") ? ["Stryker was here"] : (stryCov_9fa48("276"), [])));
  }
}
function livePreviousPort(state) {
  if (stryMutAct_9fa48("277")) {
    {}
  } else {
    stryCov_9fa48("277");
    const sameSavedPort = stryMutAct_9fa48("280") ? state.departurePort || state.departurePort === state.returnPort : stryMutAct_9fa48("279") ? false : stryMutAct_9fa48("278") ? true : (stryCov_9fa48("278", "279", "280"), state.departurePort && (stryMutAct_9fa48("282") ? state.departurePort !== state.returnPort : stryMutAct_9fa48("281") ? true : (stryCov_9fa48("281", "282"), state.departurePort === state.returnPort)));
    return (stryMutAct_9fa48("285") ? state.catchRecordId && !state.portSelectionStarted || sameSavedPort : stryMutAct_9fa48("284") ? false : stryMutAct_9fa48("283") ? true : (stryCov_9fa48("283", "284", "285"), (stryMutAct_9fa48("287") ? state.catchRecordId || !state.portSelectionStarted : stryMutAct_9fa48("286") ? true : (stryCov_9fa48("286", "287"), state.catchRecordId && (stryMutAct_9fa48("288") ? state.portSelectionStarted : (stryCov_9fa48("288"), !state.portSelectionStarted)))) && sameSavedPort)) ? state.departurePort : undefined;
  }
}
export function previousPortForConfirmation(request) {
  if (stryMutAct_9fa48("289")) {
    {}
  } else {
    stryCov_9fa48("289");
    const state = getJourneyState(request);
    if (stryMutAct_9fa48("291") ? false : stryMutAct_9fa48("290") ? true : (stryCov_9fa48("290", "291"), liveCatchRecords())) {
      if (stryMutAct_9fa48("292")) {
        {}
      } else {
        stryCov_9fa48("292");
        return livePreviousPort(state);
      }
    }
    if (stryMutAct_9fa48("295") ? state.departurePort && state.portSelectionStarted : stryMutAct_9fa48("294") ? false : stryMutAct_9fa48("293") ? true : (stryCov_9fa48("293", "294", "295"), state.departurePort || state.portSelectionStarted)) {
      if (stryMutAct_9fa48("296")) {
        {}
      } else {
        stryCov_9fa48("296");
        return undefined;
      }
    }
    const codes = getFavouritePortCodes(request);
    const previous = request.yar.get(stryMutAct_9fa48("297") ? "" : (stryCov_9fa48("297"), 'previousTripPort'));
    const code = (stryMutAct_9fa48("300") ? previous == null || codes.length === 1 : stryMutAct_9fa48("299") ? false : stryMutAct_9fa48("298") ? true : (stryCov_9fa48("298", "299", "300"), (stryMutAct_9fa48("302") ? previous != null : stryMutAct_9fa48("301") ? true : (stryCov_9fa48("301", "302"), previous == null)) && (stryMutAct_9fa48("304") ? codes.length !== 1 : stryMutAct_9fa48("303") ? true : (stryCov_9fa48("303", "304"), codes.length === 1)))) ? codes[0] : previous;
    return codes.includes(code) ? code : undefined;
  }
}
export function portSelectionPath(request, path) {
  if (stryMutAct_9fa48("305")) {
    {}
  } else {
    stryCov_9fa48("305");
    if (stryMutAct_9fa48("308") ? request.query.return === '/check-answers' : stryMutAct_9fa48("307") ? false : stryMutAct_9fa48("306") ? true : (stryCov_9fa48("306", "307", "308"), request.query.return !== (stryMutAct_9fa48("309") ? "" : (stryCov_9fa48("309"), '/check-answers')))) {
      if (stryMutAct_9fa48("310")) {
        {}
      } else {
        stryCov_9fa48("310");
        return path;
      }
    }
    const separator = path.includes(stryMutAct_9fa48("311") ? "" : (stryCov_9fa48("311"), '?')) ? stryMutAct_9fa48("312") ? "" : (stryCov_9fa48("312"), '&') : stryMutAct_9fa48("313") ? "" : (stryCov_9fa48("313"), '?');
    return stryMutAct_9fa48("314") ? `` : (stryCov_9fa48("314"), `${path}${separator}return=/check-answers`);
  }
}
export function addFavouritePortCode(request, code) {
  if (stryMutAct_9fa48("315")) {
    {}
  } else {
    stryCov_9fa48("315");
    const existing = getFavouritePortCodes(request);
    if (stryMutAct_9fa48("317") ? false : stryMutAct_9fa48("316") ? true : (stryCov_9fa48("316", "317"), existing.includes(code))) {
      if (stryMutAct_9fa48("318")) {
        {}
      } else {
        stryCov_9fa48("318");
        return existing;
      }
    }
    const updated = stryMutAct_9fa48("319") ? [] : (stryCov_9fa48("319"), [...existing, code]);
    setJourneyState(request, stryMutAct_9fa48("321") ? {} : (stryCov_9fa48("321"), {
      favouritePorts: updated
    }));
    return updated;
  }
}