// @ts-nocheck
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
import { logInfo } from '#/server/common/helpers/logging/trace-log.js';
const LOG_JOURNEY = stryMutAct_9fa48("0") ? "" : (stryCov_9fa48("0"), 'SESSION');
const LOG_ENTITY = stryMutAct_9fa48("1") ? "" : (stryCov_9fa48("1"), 'SIGNED-IN-SESSION');
const SUCCESS = stryMutAct_9fa48("2") ? "" : (stryCov_9fa48("2"), 'SUCCESS');

// Signed-in state backed by the server-side @hapi/yar session cache. Only the
// signed-in flag, sign-in time and basic account details are stored here.
const SIGNED_IN_SESSION_KEY = stryMutAct_9fa48("3") ? "" : (stryCov_9fa48("3"), 'signedIn');
const SIGNED_IN_AT_SESSION_KEY = stryMutAct_9fa48("4") ? "" : (stryCov_9fa48("4"), 'signedInAt');
const ACCOUNT_SESSION_KEY = stryMutAct_9fa48("5") ? "" : (stryCov_9fa48("5"), 'signedInAccount');

// @hapi/yar only initialises request.yar (assigning a session id) during its
// onPreAuth lifecycle step, which is skipped for synthetic responses such as an
// unmatched-route 404 — treat an uninitialised session as signed out rather
// than calling yar.get(), which throws in that case.
export function isSignedIn(request) {
  if (stryMutAct_9fa48("6")) {
    {}
  } else {
    stryCov_9fa48("6");
    if (stryMutAct_9fa48("9") ? false : stryMutAct_9fa48("8") ? true : stryMutAct_9fa48("7") ? request?.yar?.id : (stryCov_9fa48("7", "8", "9"), !(stryMutAct_9fa48("11") ? request.yar?.id : stryMutAct_9fa48("10") ? request?.yar.id : (stryCov_9fa48("10", "11"), request?.yar?.id)))) {
      if (stryMutAct_9fa48("12")) {
        {}
      } else {
        stryCov_9fa48("12");
        return stryMutAct_9fa48("13") ? true : (stryCov_9fa48("13"), false);
      }
    }
    return stryMutAct_9fa48("16") ? request.yar.get(SIGNED_IN_SESSION_KEY) !== true : stryMutAct_9fa48("15") ? false : stryMutAct_9fa48("14") ? true : (stryCov_9fa48("14", "15", "16"), request.yar.get(SIGNED_IN_SESSION_KEY) === (stryMutAct_9fa48("17") ? false : (stryCov_9fa48("17"), true)));
  }
}
export function signIn(request, account, method = stryMutAct_9fa48("18") ? "" : (stryCov_9fa48("18"), 'native')) {
  if (stryMutAct_9fa48("19")) {
    {}
  } else {
    stryCov_9fa48("19");
    // A new session id on authentication prevents session fixation.
    if (stryMutAct_9fa48("20")) {
      ;
    } else {
      stryCov_9fa48("20");
      request.yar.reset();
    }
    request.yar.set(ACCOUNT_SESSION_KEY, stryMutAct_9fa48("22") ? {} : (stryCov_9fa48("22"), {
      userId: stryMutAct_9fa48("23") ? account.userId && null : (stryCov_9fa48("23"), account.userId ?? null),
      email: account.email,
      name: account.name,
      method
    }));
    request.yar.set(SIGNED_IN_SESSION_KEY, stryMutAct_9fa48("25") ? false : (stryCov_9fa48("25"), true));
    if (stryMutAct_9fa48("26")) {
      ;
    } else {
      stryCov_9fa48("26");
      request.yar.set(SIGNED_IN_AT_SESSION_KEY, Date.now());
    }
    logInfo(stryMutAct_9fa48("28") ? {} : (stryCov_9fa48("28"), {
      journey: LOG_JOURNEY,
      entity: LOG_ENTITY,
      fn: stryMutAct_9fa48("29") ? "" : (stryCov_9fa48("29"), 'signIn'),
      message: SUCCESS,
      data: stryMutAct_9fa48("30") ? {} : (stryCov_9fa48("30"), {
        method
      }),
      logger: request.logger
    }));
  }
}
export function getSignedInAccount(request) {
  if (stryMutAct_9fa48("31")) {
    {}
  } else {
    stryCov_9fa48("31");
    return isSignedIn(request) ? request.yar.get(ACCOUNT_SESSION_KEY) : null;
  }
}
export function isSessionExpired(request, maxAgeMs, now = Date.now()) {
  if (stryMutAct_9fa48("32")) {
    {}
  } else {
    stryCov_9fa48("32");
    const signedInAt = request.yar.get(SIGNED_IN_AT_SESSION_KEY);
    return stryMutAct_9fa48("35") ? typeof signedInAt !== 'number' && now - signedInAt > maxAgeMs : stryMutAct_9fa48("34") ? false : stryMutAct_9fa48("33") ? true : (stryCov_9fa48("33", "34", "35"), (stryMutAct_9fa48("37") ? typeof signedInAt === 'number' : stryMutAct_9fa48("36") ? false : (stryCov_9fa48("36", "37"), typeof signedInAt !== (stryMutAct_9fa48("38") ? "" : (stryCov_9fa48("38"), 'number')))) || (stryMutAct_9fa48("41") ? now - signedInAt <= maxAgeMs : stryMutAct_9fa48("40") ? now - signedInAt >= maxAgeMs : stryMutAct_9fa48("39") ? false : (stryCov_9fa48("39", "40", "41"), (stryMutAct_9fa48("42") ? now + signedInAt : (stryCov_9fa48("42"), now - signedInAt)) > maxAgeMs)));
  }
}

// Clears the signed-in flag and the in-progress catch-record journey state.
export function signOut(request) {
  if (stryMutAct_9fa48("43")) {
    {}
  } else {
    stryCov_9fa48("43");
    if (stryMutAct_9fa48("44")) {
      ;
    } else {
      stryCov_9fa48("44");
      request.yar.reset();
    }
    logInfo(stryMutAct_9fa48("46") ? {} : (stryCov_9fa48("46"), {
      journey: LOG_JOURNEY,
      entity: LOG_ENTITY,
      fn: stryMutAct_9fa48("47") ? "" : (stryCov_9fa48("47"), 'signOut'),
      message: SUCCESS,
      logger: request.logger
    }));
  }
}