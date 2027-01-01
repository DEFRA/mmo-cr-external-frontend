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
import Joi from 'joi';
import { catchRecordCaption, getJourneyState, resolveNextPath, setJourneyState } from '#/server/common/helpers/journey/navigation.js';
import { statusCodes } from '#/server/common/constants/status-codes.js';
import { t } from '#/server/common/helpers/i18n/translator.js';
function viewContext(request, overrides = {}) {
  if (stryMutAct_9fa48("379")) {
    {}
  } else {
    stryCov_9fa48("379");
    const pageTitle = t(stryMutAct_9fa48("380") ? "" : (stryCov_9fa48("380"), 'tripDate.title'));
    return stryMutAct_9fa48("381") ? {} : (stryCov_9fa48("381"), {
      pageTitle,
      heading: pageTitle,
      caption: catchRecordCaption(request),
      tripSameDate: getJourneyState(request).tripSameDate,
      backLink: stryMutAct_9fa48("382") ? {} : (stryCov_9fa48("382"), {
        href: stryMutAct_9fa48("383") ? "" : (stryCov_9fa48("383"), '/select-vessel'),
        text: t(stryMutAct_9fa48("384") ? "" : (stryCov_9fa48("384"), 'header.back'))
      }),
      ...overrides
    });
  }
}
export const tripDateController = stryMutAct_9fa48("385") ? {} : (stryCov_9fa48("385"), {
  handler(request, h) {
    if (stryMutAct_9fa48("386")) {
      {}
    } else {
      stryCov_9fa48("386");
      return h.view(stryMutAct_9fa48("387") ? "" : (stryCov_9fa48("387"), 'trip-date/index'), viewContext(request));
    }
  }
});
export const tripDateSubmitController = stryMutAct_9fa48("388") ? {} : (stryCov_9fa48("388"), {
  options: stryMutAct_9fa48("389") ? {} : (stryCov_9fa48("389"), {
    validate: stryMutAct_9fa48("390") ? {} : (stryCov_9fa48("390"), {
      payload: Joi.object(stryMutAct_9fa48("391") ? {} : (stryCov_9fa48("391"), {
        tripSameDate: Joi.string().valid(stryMutAct_9fa48("392") ? "" : (stryCov_9fa48("392"), 'yes'), stryMutAct_9fa48("393") ? "" : (stryCov_9fa48("393"), 'no')).required()
      })),
      failAction(request, h) {
        if (stryMutAct_9fa48("394")) {
          {}
        } else {
          stryCov_9fa48("394");
          const errorText = t(stryMutAct_9fa48("395") ? "" : (stryCov_9fa48("395"), 'tripDate.error'));
          return h.view(stryMutAct_9fa48("396") ? "" : (stryCov_9fa48("396"), 'trip-date/index'), viewContext(request, stryMutAct_9fa48("397") ? {} : (stryCov_9fa48("397"), {
            errorSummary: stryMutAct_9fa48("398") ? {} : (stryCov_9fa48("398"), {
              titleText: t(stryMutAct_9fa48("399") ? "" : (stryCov_9fa48("399"), 'common.errorSummary.title')),
              errorList: stryMutAct_9fa48("400") ? [] : (stryCov_9fa48("400"), [stryMutAct_9fa48("401") ? {} : (stryCov_9fa48("401"), {
                text: errorText,
                href: stryMutAct_9fa48("402") ? "" : (stryCov_9fa48("402"), '#tripSameDate')
              })])
            }),
            fieldErrors: stryMutAct_9fa48("403") ? {} : (stryCov_9fa48("403"), {
              tripSameDate: errorText
            })
          }))).code(statusCodes.ok).takeover();
        }
      }
    })
  }),
  handler(request, h) {
    if (stryMutAct_9fa48("404")) {
      {}
    } else {
      stryCov_9fa48("404");
      const {
        tripSameDate
      } = request.payload;
      setJourneyState(request, stryMutAct_9fa48("406") ? {} : (stryCov_9fa48("406"), {
        tripSameDate: stryMutAct_9fa48("409") ? tripSameDate !== 'yes' : stryMutAct_9fa48("408") ? false : stryMutAct_9fa48("407") ? true : (stryCov_9fa48("407", "408", "409"), tripSameDate === (stryMutAct_9fa48("410") ? "" : (stryCov_9fa48("410"), 'yes')))
      }));
      return h.redirect(resolveNextPath(request, (stryMutAct_9fa48("413") ? tripSameDate !== 'yes' : stryMutAct_9fa48("412") ? false : stryMutAct_9fa48("411") ? true : (stryCov_9fa48("411", "412", "413"), tripSameDate === (stryMutAct_9fa48("414") ? "" : (stryCov_9fa48("414"), 'yes')))) ? stryMutAct_9fa48("415") ? "" : (stryCov_9fa48("415"), '/departure-port') : stryMutAct_9fa48("416") ? "" : (stryCov_9fa48("416"), '/trip-departure-date'))).code(statusCodes.seeOther);
    }
  }
});