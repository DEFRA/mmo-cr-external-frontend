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
import { t } from '#/server/common/helpers/i18n/translator.js';

// Structural + business-rule validation for a GOV.UK date-input day/month/year triple.
const MONTHS_IN_YEAR = 12;
const YEAR_DIGITS = 4;
const DATE_PART_DIGITS = 2;
const DATE_PARTS = stryMutAct_9fa48("48") ? [] : (stryCov_9fa48("48"), [stryMutAct_9fa48("49") ? "" : (stryCov_9fa48("49"), 'day'), stryMutAct_9fa48("50") ? "" : (stryCov_9fa48("50"), 'month'), stryMutAct_9fa48("51") ? "" : (stryCov_9fa48("51"), 'year')]);
export function dateInputValues(isoDate) {
  if (stryMutAct_9fa48("52")) {
    {}
  } else {
    stryCov_9fa48("52");
    if (stryMutAct_9fa48("55") ? false : stryMutAct_9fa48("54") ? true : stryMutAct_9fa48("53") ? isoDate : (stryCov_9fa48("53", "54", "55"), !isoDate)) {
      if (stryMutAct_9fa48("56")) {
        {}
      } else {
        stryCov_9fa48("56");
        return {};
      }
    }
    const [year, month, day] = isoDate.split(stryMutAct_9fa48("57") ? "" : (stryCov_9fa48("57"), '-'));
    return stryMutAct_9fa48("58") ? {} : (stryCov_9fa48("58"), {
      day: String(Number(day)),
      month: String(Number(month)),
      year
    });
  }
}
function isMissing(value) {
  if (stryMutAct_9fa48("59")) {
    {}
  } else {
    stryCov_9fa48("59");
    return stryMutAct_9fa48("62") ? (value === undefined || value === null) && String(value).trim() === '' : stryMutAct_9fa48("61") ? false : stryMutAct_9fa48("60") ? true : (stryCov_9fa48("60", "61", "62"), (stryMutAct_9fa48("64") ? value === undefined && value === null : stryMutAct_9fa48("63") ? false : (stryCov_9fa48("63", "64"), (stryMutAct_9fa48("66") ? value !== undefined : stryMutAct_9fa48("65") ? false : (stryCov_9fa48("65", "66"), value === undefined)) || (stryMutAct_9fa48("68") ? value !== null : stryMutAct_9fa48("67") ? false : (stryCov_9fa48("67", "68"), value === null)))) || (stryMutAct_9fa48("70") ? String(value).trim() !== '' : stryMutAct_9fa48("69") ? false : (stryCov_9fa48("69", "70"), (stryMutAct_9fa48("71") ? String(value) : (stryCov_9fa48("71"), String(value).trim())) === (stryMutAct_9fa48("72") ? "Stryker was here!" : (stryCov_9fa48("72"), '')))));
  }
}
function isNumeric(value) {
  if (stryMutAct_9fa48("73")) {
    {}
  } else {
    stryCov_9fa48("73");
    return (stryMutAct_9fa48("78") ? /^-?\D+$/ : stryMutAct_9fa48("77") ? /^-?\d$/ : stryMutAct_9fa48("76") ? /^-\d+$/ : stryMutAct_9fa48("75") ? /^-?\d+/ : stryMutAct_9fa48("74") ? /-?\d+$/ : (stryCov_9fa48("74", "75", "76", "77", "78"), /^-?\d+$/)).test(stryMutAct_9fa48("79") ? String(value) : (stryCov_9fa48("79"), String(value).trim()));
  }
}
function isYearFormatValid(value) {
  if (stryMutAct_9fa48("80")) {
    {}
  } else {
    stryCov_9fa48("80");
    return (stryMutAct_9fa48("84") ? /^\D{4}$/ : stryMutAct_9fa48("83") ? /^\d$/ : stryMutAct_9fa48("82") ? /^\d{4}/ : stryMutAct_9fa48("81") ? /\d{4}$/ : (stryCov_9fa48("81", "82", "83", "84"), /^\d{4}$/)).test(stryMutAct_9fa48("85") ? String(value) : (stryCov_9fa48("85"), String(value).trim()));
  }
}
function toIsoDate(dayNum, monthNum, yearNum) {
  if (stryMutAct_9fa48("86")) {
    {}
  } else {
    stryCov_9fa48("86");
    return stryMutAct_9fa48("87") ? `` : (stryCov_9fa48("87"), `${String(yearNum).padStart(YEAR_DIGITS, stryMutAct_9fa48("88") ? "" : (stryCov_9fa48("88"), '0'))}-${String(monthNum).padStart(DATE_PART_DIGITS, stryMutAct_9fa48("89") ? "" : (stryCov_9fa48("89"), '0'))}-${String(dayNum).padStart(DATE_PART_DIGITS, stryMutAct_9fa48("90") ? "" : (stryCov_9fa48("90"), '0'))}`);
  }
}

// Numeric form of an ISO date (e.g. '2025-07-24' -> 20250724) so bounds are compared as numbers, not strings.
function isoDateValue(isoDate) {
  if (stryMutAct_9fa48("91")) {
    {}
  } else {
    stryCov_9fa48("91");
    return Number(isoDate.replaceAll(stryMutAct_9fa48("92") ? "" : (stryCov_9fa48("92"), '-'), stryMutAct_9fa48("93") ? "Stryker was here!" : (stryCov_9fa48("93"), '')));
  }
}

// Uses the UTC Date constructor's own calendar rules (leap years, month lengths) rather than
// reimplementing them - an out-of-range day/month rolls over into a different date, which is
// detected by the roundtrip year/month/day comparison below.
function isValidCalendarDate(dayNum, monthNum, yearNum) {
  if (stryMutAct_9fa48("94")) {
    {}
  } else {
    stryCov_9fa48("94");
    if (stryMutAct_9fa48("97") ? monthNum < 1 && monthNum > MONTHS_IN_YEAR : stryMutAct_9fa48("96") ? false : stryMutAct_9fa48("95") ? true : (stryCov_9fa48("95", "96", "97"), (stryMutAct_9fa48("100") ? monthNum >= 1 : stryMutAct_9fa48("99") ? monthNum <= 1 : stryMutAct_9fa48("98") ? false : (stryCov_9fa48("98", "99", "100"), monthNum < 1)) || (stryMutAct_9fa48("103") ? monthNum <= MONTHS_IN_YEAR : stryMutAct_9fa48("102") ? monthNum >= MONTHS_IN_YEAR : stryMutAct_9fa48("101") ? false : (stryCov_9fa48("101", "102", "103"), monthNum > MONTHS_IN_YEAR)))) {
      if (stryMutAct_9fa48("104")) {
        {}
      } else {
        stryCov_9fa48("104");
        return stryMutAct_9fa48("105") ? true : (stryCov_9fa48("105"), false);
      }
    }
    const date = new Date(Date.UTC(yearNum, stryMutAct_9fa48("106") ? monthNum + 1 : (stryCov_9fa48("106"), monthNum - 1), dayNum));
    return stryMutAct_9fa48("109") ? date.getUTCFullYear() === yearNum && date.getUTCMonth() === monthNum - 1 || date.getUTCDate() === dayNum : stryMutAct_9fa48("108") ? false : stryMutAct_9fa48("107") ? true : (stryCov_9fa48("107", "108", "109"), (stryMutAct_9fa48("111") ? date.getUTCFullYear() === yearNum || date.getUTCMonth() === monthNum - 1 : stryMutAct_9fa48("110") ? true : (stryCov_9fa48("110", "111"), (stryMutAct_9fa48("113") ? date.getUTCFullYear() !== yearNum : stryMutAct_9fa48("112") ? true : (stryCov_9fa48("112", "113"), date.getUTCFullYear() === yearNum)) && (stryMutAct_9fa48("115") ? date.getUTCMonth() !== monthNum - 1 : stryMutAct_9fa48("114") ? true : (stryCov_9fa48("114", "115"), date.getUTCMonth() === (stryMutAct_9fa48("116") ? monthNum + 1 : (stryCov_9fa48("116"), monthNum - 1)))))) && (stryMutAct_9fa48("118") ? date.getUTCDate() !== dayNum : stryMutAct_9fa48("117") ? true : (stryCov_9fa48("117", "118"), date.getUTCDate() === dayNum)));
  }
}
export function formatIsoDate(isoDate) {
  if (stryMutAct_9fa48("119")) {
    {}
  } else {
    stryCov_9fa48("119");
    const [year, month, day] = isoDate.split(stryMutAct_9fa48("120") ? "" : (stryCov_9fa48("120"), '-')).map(Number);
    const monthName = new Date(Date.UTC(year, stryMutAct_9fa48("121") ? month + 1 : (stryCov_9fa48("121"), month - 1), day)).toLocaleString(stryMutAct_9fa48("122") ? "" : (stryCov_9fa48("122"), 'en-GB'), stryMutAct_9fa48("123") ? {} : (stryCov_9fa48("123"), {
      month: stryMutAct_9fa48("124") ? "" : (stryCov_9fa48("124"), 'long'),
      timeZone: stryMutAct_9fa48("125") ? "" : (stryCov_9fa48("125"), 'UTC')
    }));
    return stryMutAct_9fa48("126") ? `` : (stryCov_9fa48("126"), `${day} ${monthName} ${year}`);
  }
}
const MS_PER_DAY = stryMutAct_9fa48("127") ? 24 * 60 * 60 / 1000 : (stryCov_9fa48("127"), (stryMutAct_9fa48("128") ? 24 * 60 / 60 : (stryCov_9fa48("128"), (stryMutAct_9fa48("129") ? 24 / 60 : (stryCov_9fa48("129"), 24 * 60)) * 60)) * 1000);
export function addDaysToIsoDate(isoDate, days) {
  if (stryMutAct_9fa48("130")) {
    {}
  } else {
    stryCov_9fa48("130");
    const [year, month, day] = isoDate.split(stryMutAct_9fa48("131") ? "" : (stryCov_9fa48("131"), '-')).map(Number);
    const date = new Date(stryMutAct_9fa48("132") ? Date.UTC(year, month - 1, day) - days * MS_PER_DAY : (stryCov_9fa48("132"), Date.UTC(year, stryMutAct_9fa48("133") ? month + 1 : (stryCov_9fa48("133"), month - 1), day) + (stryMutAct_9fa48("134") ? days / MS_PER_DAY : (stryCov_9fa48("134"), days * MS_PER_DAY))));
    return toIsoDate(date.getUTCDate(), stryMutAct_9fa48("135") ? date.getUTCMonth() - 1 : (stryCov_9fa48("135"), date.getUTCMonth() + 1), date.getUTCFullYear());
  }
}
export function todayIsoDate() {
  if (stryMutAct_9fa48("136")) {
    {}
  } else {
    stryCov_9fa48("136");
    const now = new Date();
    return toIsoDate(now.getUTCDate(), stryMutAct_9fa48("137") ? now.getUTCMonth() - 1 : (stryCov_9fa48("137"), now.getUTCMonth() + 1), now.getUTCFullYear());
  }
}
function checkMissingFields(values, options) {
  if (stryMutAct_9fa48("138")) {
    {}
  } else {
    stryCov_9fa48("138");
    const missingParts = stryMutAct_9fa48("139") ? DATE_PARTS : (stryCov_9fa48("139"), DATE_PARTS.filter(stryMutAct_9fa48("140") ? () => undefined : (stryCov_9fa48("140"), part => isMissing(values[part]))));
    if (stryMutAct_9fa48("143") ? missingParts.length !== DATE_PARTS.length : stryMutAct_9fa48("142") ? false : stryMutAct_9fa48("141") ? true : (stryCov_9fa48("141", "142", "143"), missingParts.length === DATE_PARTS.length)) {
      if (stryMutAct_9fa48("144")) {
        {}
      } else {
        stryCov_9fa48("144");
        return stryMutAct_9fa48("145") ? {} : (stryCov_9fa48("145"), {
          isValid: stryMutAct_9fa48("146") ? true : (stryCov_9fa48("146"), false),
          errorMessage: stryMutAct_9fa48("147") ? options.missingMessages?.all && `Enter ${options.subject}` : (stryCov_9fa48("147"), (stryMutAct_9fa48("148") ? options.missingMessages.all : (stryCov_9fa48("148"), options.missingMessages?.all)) ?? (stryMutAct_9fa48("149") ? `` : (stryCov_9fa48("149"), `Enter ${options.subject}`))),
          fieldErrors: stryMutAct_9fa48("150") ? {} : (stryCov_9fa48("150"), {
            day: stryMutAct_9fa48("151") ? false : (stryCov_9fa48("151"), true),
            month: stryMutAct_9fa48("152") ? false : (stryCov_9fa48("152"), true),
            year: stryMutAct_9fa48("153") ? false : (stryCov_9fa48("153"), true)
          }),
          values
        });
      }
    }
    if (stryMutAct_9fa48("157") ? missingParts.length <= 0 : stryMutAct_9fa48("156") ? missingParts.length >= 0 : stryMutAct_9fa48("155") ? false : stryMutAct_9fa48("154") ? true : (stryCov_9fa48("154", "155", "156", "157"), missingParts.length > 0)) {
      if (stryMutAct_9fa48("158")) {
        {}
      } else {
        stryCov_9fa48("158");
        const missingMessageKey = stryMutAct_9fa48("159") ? missingParts[0] - missingParts.slice(1).map(part => part[0].toUpperCase() + part.slice(1)).join('') : (stryCov_9fa48("159"), missingParts[0] + (stryMutAct_9fa48("160") ? missingParts.map(part => part[0].toUpperCase() + part.slice(1)).join('') : (stryCov_9fa48("160"), missingParts.slice(1).map(stryMutAct_9fa48("161") ? () => undefined : (stryCov_9fa48("161"), part => stryMutAct_9fa48("162") ? part[0].toUpperCase() - part.slice(1) : (stryCov_9fa48("162"), (stryMutAct_9fa48("163") ? part[0].toLowerCase() : (stryCov_9fa48("163"), part[0].toUpperCase())) + (stryMutAct_9fa48("164") ? part : (stryCov_9fa48("164"), part.slice(1)))))).join(stryMutAct_9fa48("165") ? "Stryker was here!" : (stryCov_9fa48("165"), '')))));
        return stryMutAct_9fa48("166") ? {} : (stryCov_9fa48("166"), {
          isValid: stryMutAct_9fa48("167") ? true : (stryCov_9fa48("167"), false),
          errorMessage: stryMutAct_9fa48("168") ? options.missingMessages?.[missingMessageKey] && `${options.partSubject} must include a ${missingParts.join(' and ')}` : (stryCov_9fa48("168"), (stryMutAct_9fa48("169") ? options.missingMessages[missingMessageKey] : (stryCov_9fa48("169"), options.missingMessages?.[missingMessageKey])) ?? (stryMutAct_9fa48("170") ? `` : (stryCov_9fa48("170"), `${options.partSubject} must include a ${missingParts.join(stryMutAct_9fa48("171") ? "" : (stryCov_9fa48("171"), ' and '))}`))),
          fieldErrors: stryMutAct_9fa48("172") ? {} : (stryCov_9fa48("172"), {
            day: missingParts.includes(stryMutAct_9fa48("173") ? "" : (stryCov_9fa48("173"), 'day')),
            month: missingParts.includes(stryMutAct_9fa48("174") ? "" : (stryCov_9fa48("174"), 'month')),
            year: missingParts.includes(stryMutAct_9fa48("175") ? "" : (stryCov_9fa48("175"), 'year'))
          }),
          values
        });
      }
    }
    return null;
  }
}
function checkFormat(values, options) {
  if (stryMutAct_9fa48("176")) {
    {}
  } else {
    stryCov_9fa48("176");
    const {
      day,
      month,
      year
    } = values;
    const formatMessage = stryMutAct_9fa48("177") ? options.formatMessage && t('validation.date.realDate') : (stryCov_9fa48("177"), options.formatMessage ?? t(stryMutAct_9fa48("178") ? "" : (stryCov_9fa48("178"), 'validation.date.realDate')));
    if (stryMutAct_9fa48("181") ? isNumeric(day) && isNumeric(month) || isYearFormatValid(year) : stryMutAct_9fa48("180") ? false : stryMutAct_9fa48("179") ? true : (stryCov_9fa48("179", "180", "181"), (stryMutAct_9fa48("183") ? isNumeric(day) || isNumeric(month) : stryMutAct_9fa48("182") ? true : (stryCov_9fa48("182", "183"), isNumeric(day) && isNumeric(month))) && isYearFormatValid(year))) {
      if (stryMutAct_9fa48("184")) {
        {}
      } else {
        stryCov_9fa48("184");
        return null;
      }
    }
    return stryMutAct_9fa48("185") ? {} : (stryCov_9fa48("185"), {
      isValid: stryMutAct_9fa48("186") ? true : (stryCov_9fa48("186"), false),
      errorMessage: formatMessage,
      fieldErrors: stryMutAct_9fa48("187") ? {} : (stryCov_9fa48("187"), {
        day: stryMutAct_9fa48("188") ? isNumeric(day) : (stryCov_9fa48("188"), !isNumeric(day)),
        month: stryMutAct_9fa48("189") ? isNumeric(month) : (stryCov_9fa48("189"), !isNumeric(month)),
        year: stryMutAct_9fa48("190") ? isYearFormatValid(year) : (stryCov_9fa48("190"), !isYearFormatValid(year))
      }),
      values
    });
  }
}
function checkRealDate(values, options) {
  if (stryMutAct_9fa48("191")) {
    {}
  } else {
    stryCov_9fa48("191");
    const dayNum = Number(values.day);
    const monthNum = Number(values.month);
    const yearNum = Number(values.year);
    const monthValid = stryMutAct_9fa48("194") ? monthNum >= 1 || monthNum <= MONTHS_IN_YEAR : stryMutAct_9fa48("193") ? false : stryMutAct_9fa48("192") ? true : (stryCov_9fa48("192", "193", "194"), (stryMutAct_9fa48("197") ? monthNum < 1 : stryMutAct_9fa48("196") ? monthNum > 1 : stryMutAct_9fa48("195") ? true : (stryCov_9fa48("195", "196", "197"), monthNum >= 1)) && (stryMutAct_9fa48("200") ? monthNum > MONTHS_IN_YEAR : stryMutAct_9fa48("199") ? monthNum < MONTHS_IN_YEAR : stryMutAct_9fa48("198") ? true : (stryCov_9fa48("198", "199", "200"), monthNum <= MONTHS_IN_YEAR)));
    const dayValid = stryMutAct_9fa48("203") ? monthValid || isValidCalendarDate(dayNum, monthNum, yearNum) : stryMutAct_9fa48("202") ? false : stryMutAct_9fa48("201") ? true : (stryCov_9fa48("201", "202", "203"), monthValid && isValidCalendarDate(dayNum, monthNum, yearNum));
    const formatMessage = stryMutAct_9fa48("204") ? options.formatMessage && t('validation.date.realDate') : (stryCov_9fa48("204"), options.formatMessage ?? t(stryMutAct_9fa48("205") ? "" : (stryCov_9fa48("205"), 'validation.date.realDate')));
    if (stryMutAct_9fa48("208") ? monthValid || dayValid : stryMutAct_9fa48("207") ? false : stryMutAct_9fa48("206") ? true : (stryCov_9fa48("206", "207", "208"), monthValid && dayValid)) {
      if (stryMutAct_9fa48("209")) {
        {}
      } else {
        stryCov_9fa48("209");
        return null;
      }
    }
    return stryMutAct_9fa48("210") ? {} : (stryCov_9fa48("210"), {
      isValid: stryMutAct_9fa48("211") ? true : (stryCov_9fa48("211"), false),
      errorMessage: formatMessage,
      fieldErrors: stryMutAct_9fa48("212") ? {} : (stryCov_9fa48("212"), {
        day: stryMutAct_9fa48("213") ? dayValid : (stryCov_9fa48("213"), !dayValid),
        month: stryMutAct_9fa48("214") ? monthValid : (stryCov_9fa48("214"), !monthValid),
        year: stryMutAct_9fa48("215") ? true : (stryCov_9fa48("215"), false)
      }),
      values
    });
  }
}
function checkBounds(isoDate, values, options) {
  if (stryMutAct_9fa48("216")) {
    {}
  } else {
    stryCov_9fa48("216");
    const {
      minDate,
      minDateMessage,
      maxDate = todayIsoDate(),
      maxDateMessage,
      notBeforeDate,
      notBeforeMessage,
      notAfterDate,
      notAfterMessage
    } = options;
    const isoValue = isoDateValue(isoDate);
    const fieldErrors = stryMutAct_9fa48("217") ? {} : (stryCov_9fa48("217"), {
      day: stryMutAct_9fa48("218") ? false : (stryCov_9fa48("218"), true),
      month: stryMutAct_9fa48("219") ? false : (stryCov_9fa48("219"), true),
      year: stryMutAct_9fa48("220") ? false : (stryCov_9fa48("220"), true)
    });
    if (stryMutAct_9fa48("223") ? minDate || isoValue < isoDateValue(minDate) : stryMutAct_9fa48("222") ? false : stryMutAct_9fa48("221") ? true : (stryCov_9fa48("221", "222", "223"), minDate && (stryMutAct_9fa48("226") ? isoValue >= isoDateValue(minDate) : stryMutAct_9fa48("225") ? isoValue <= isoDateValue(minDate) : stryMutAct_9fa48("224") ? true : (stryCov_9fa48("224", "225", "226"), isoValue < isoDateValue(minDate))))) {
      if (stryMutAct_9fa48("227")) {
        {}
      } else {
        stryCov_9fa48("227");
        return stryMutAct_9fa48("228") ? {} : (stryCov_9fa48("228"), {
          isValid: stryMutAct_9fa48("229") ? true : (stryCov_9fa48("229"), false),
          errorMessage: minDateMessage,
          fieldErrors,
          values
        });
      }
    }
    if (stryMutAct_9fa48("232") ? maxDate || isoValue > isoDateValue(maxDate) : stryMutAct_9fa48("231") ? false : stryMutAct_9fa48("230") ? true : (stryCov_9fa48("230", "231", "232"), maxDate && (stryMutAct_9fa48("235") ? isoValue <= isoDateValue(maxDate) : stryMutAct_9fa48("234") ? isoValue >= isoDateValue(maxDate) : stryMutAct_9fa48("233") ? true : (stryCov_9fa48("233", "234", "235"), isoValue > isoDateValue(maxDate))))) {
      if (stryMutAct_9fa48("236")) {
        {}
      } else {
        stryCov_9fa48("236");
        return stryMutAct_9fa48("237") ? {} : (stryCov_9fa48("237"), {
          isValid: stryMutAct_9fa48("238") ? true : (stryCov_9fa48("238"), false),
          errorMessage: maxDateMessage,
          fieldErrors,
          values
        });
      }
    }
    if (stryMutAct_9fa48("241") ? notBeforeDate || isoValue < isoDateValue(notBeforeDate) : stryMutAct_9fa48("240") ? false : stryMutAct_9fa48("239") ? true : (stryCov_9fa48("239", "240", "241"), notBeforeDate && (stryMutAct_9fa48("244") ? isoValue >= isoDateValue(notBeforeDate) : stryMutAct_9fa48("243") ? isoValue <= isoDateValue(notBeforeDate) : stryMutAct_9fa48("242") ? true : (stryCov_9fa48("242", "243", "244"), isoValue < isoDateValue(notBeforeDate))))) {
      if (stryMutAct_9fa48("245")) {
        {}
      } else {
        stryCov_9fa48("245");
        return stryMutAct_9fa48("246") ? {} : (stryCov_9fa48("246"), {
          isValid: stryMutAct_9fa48("247") ? true : (stryCov_9fa48("247"), false),
          errorMessage: notBeforeMessage,
          fieldErrors,
          values
        });
      }
    }
    if (stryMutAct_9fa48("250") ? notAfterDate || isoValue > isoDateValue(notAfterDate) : stryMutAct_9fa48("249") ? false : stryMutAct_9fa48("248") ? true : (stryCov_9fa48("248", "249", "250"), notAfterDate && (stryMutAct_9fa48("253") ? isoValue <= isoDateValue(notAfterDate) : stryMutAct_9fa48("252") ? isoValue >= isoDateValue(notAfterDate) : stryMutAct_9fa48("251") ? true : (stryCov_9fa48("251", "252", "253"), isoValue > isoDateValue(notAfterDate))))) {
      if (stryMutAct_9fa48("254")) {
        {}
      } else {
        stryCov_9fa48("254");
        return stryMutAct_9fa48("255") ? {} : (stryCov_9fa48("255"), {
          isValid: stryMutAct_9fa48("256") ? true : (stryCov_9fa48("256"), false),
          errorMessage: notAfterMessage,
          fieldErrors,
          values
        });
      }
    }
    return null;
  }
}

/**
 * Validates a GOV.UK date-input day/month/year triple.
 * @param {{day: string, month: string, year: string}} parts
 * @param {string} _fieldPrefix the govukDateInput namePrefix/id used for this field (unused, kept for call-site clarity)
 * @param {object} options
 * @param {string} options.subject phrase used in the "Enter <subject>" all-missing message
 * @param {string} options.partSubject phrase starting per-field missing messages
 *   (e.g. "<partSubject> must include a day")
 * @param {string} [options.formatMessage] message shown when the date isn't a real date
 * @param {string} [options.minDate] earliest allowed ISO date (inclusive)
 * @param {string} [options.minDateMessage] message shown when the date is before minDate
 * @param {string} [options.maxDate] latest allowed ISO date (inclusive), defaults to today
 * @param {string} [options.maxDateMessage] message shown when the date is after maxDate
 * @param {string} [options.notBeforeDate] another ISO date this one must not be earlier than
 * @param {string} [options.notBeforeMessage] message shown when earlier than notBeforeDate
 * @param {string} [options.notAfterDate] another ISO date this one must not be later than
 * @param {string} [options.notAfterMessage] message shown when later than notAfterDate
 */
export function validateDateInput({
  day,
  month,
  year
}, _fieldPrefix, options) {
  if (stryMutAct_9fa48("257")) {
    {}
  } else {
    stryCov_9fa48("257");
    const values = stryMutAct_9fa48("258") ? {} : (stryCov_9fa48("258"), {
      day,
      month,
      year
    });
    const result = stryMutAct_9fa48("261") ? (checkMissingFields(values, options) || checkFormat(values, options)) && checkRealDate(values, options) : stryMutAct_9fa48("260") ? false : stryMutAct_9fa48("259") ? true : (stryCov_9fa48("259", "260", "261"), (stryMutAct_9fa48("263") ? checkMissingFields(values, options) && checkFormat(values, options) : stryMutAct_9fa48("262") ? false : (stryCov_9fa48("262", "263"), checkMissingFields(values, options) || checkFormat(values, options))) || checkRealDate(values, options));
    if (stryMutAct_9fa48("265") ? false : stryMutAct_9fa48("264") ? true : (stryCov_9fa48("264", "265"), result)) {
      if (stryMutAct_9fa48("266")) {
        {}
      } else {
        stryCov_9fa48("266");
        return result;
      }
    }
    const isoDate = toIsoDate(Number(day), Number(month), Number(year));
    const boundsResult = checkBounds(isoDate, values, options);
    return stryMutAct_9fa48("269") ? boundsResult && {
      isValid: true,
      isoDate
    } : stryMutAct_9fa48("268") ? false : stryMutAct_9fa48("267") ? true : (stryCov_9fa48("267", "268", "269"), boundsResult || (stryMutAct_9fa48("270") ? {} : (stryCov_9fa48("270"), {
      isValid: stryMutAct_9fa48("271") ? false : (stryCov_9fa48("271"), true),
      isoDate
    })));
  }
}