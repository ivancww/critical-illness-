/* AVA Critical Illness Official Data API
 * Bound to: 危疾app info
 * Keep the existing Web App deployment and /exec URL.
 */

const CONFIG = {
  API_VERSION: '1.2.0',
  APP_ID: 'critical-illness',
  FIREBASE_CUSTOM_TOKEN_AUDIENCE: 'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit',
  PLATFORM_VERIFY_ENDPOINT: 'https://script.google.com/macros/s/AKfycbzVf1fuxcq8GPSOzS8WvcAtubqaawFj0rbVjxe0LOLKfwbYkRZf7Vs61Q0T73UG6dznww/exec',
  DATA_SHEETS: ['Plans', 'Benefits', 'Claim_Rules', 'Health_Program', 'Product_Content', 'Settings_Versions'],
  PREMIUM_SHEETS: {
    OYS2_MALE: '男愛伴航2保費',
    OYS2_FEMALE: '女愛伴航2保費',
    SCE_MALE: '男簡護危疾保保費',
    SCE_FEMALE: '女簡護危疾保保費'
  },
  DATASET_VERSION_KEYS: {
    Plans: 'dataset_plans_version',
    Benefits: 'dataset_benefits_version',
    Claim_Rules: 'dataset_claims_version',
    Health_Program: 'dataset_health_version',
    Product_Content: 'dataset_content_version'
  }
};

const ADMIN_DATASETS = {
  Plans: {
    id: 'plan_id',
    fields: ['plan_name', 'short_name', 'plan_category', 'protection_style', 'active', 'sort_order']
  },
  Benefits: {
    id: 'benefit_id',
    fields: ['benefit_type', 'benefit_name', 'payout_percent', 'max_payout', 'max_claims', 'display_text', 'sort_order', 'enabled']
  },
  Claim_Rules: {
    id: 'rule_id',
    fields: ['condition_name', 'claim_phase', 'claim_option', 'shared_pool_percent', 'option_switch_rule', 'payout_type', 'payout_value', 'interval_value', 'interval_unit', 'max_claims', 'max_months', 'duration_rule', 'display_label', 'sort_order', 'enabled']
  },
  Health_Program: {
    id: 'health_rule_id',
    fields: ['program_name', 'effect_type', 'effect_value', 'annual_fee', 'feature_1', 'feature_2', 'feature_3', 'display_text', 'enabled']
  },
  Product_Content: {
    id: 'content_id',
    fields: ['category', 'title', 'short_text', 'resource_type', 'resource_ref', 'sort_order', 'enabled']
  },
  Settings_Versions: {
    id: 'setting_key',
    fields: ['setting_value']
  }
};

const PROTECTED_FIELDS = new Set([
  'id',
  'plan_id',
  'benefit_id',
  'rule_id',
  'health_rule_id',
  'content_id',
  'setting_key',
  'product_code',
  'currency',
  'rate_basis',
  'data_type',
  'description',
  'version',
  'created_at',
  'createdAt',
  'updated_at',
  'updatedAt',
  'row_version',
  'record_version',
  'dataset_version',
  'shared_pool_id',
  'sequence',
  'premium_rate',
  'premium_matrix',
  'calculation_rule',
  'security'
]);

function json_(value) {
  return ContentService
    .createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}

function success_(data, extra) {
  return Object.assign({
    success: true,
    apiVersion: CONFIG.API_VERSION,
    data: data || {}
  }, extra || {});
}

function failure_(code, message, details) {
  return json_({
    success: false,
    apiVersion: CONFIG.API_VERSION,
    error: {
      code: code,
      message: message,
      details: details || null
    }
  });
}

function requestBody_(e) {
  try {
    return JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (_) {
    return null;
  }
}

function book_() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  if (!book) throw new Error('Bound spreadsheet is unavailable');
  return book;
}

// Keep canonical API dataset keys stable; accept both old and new tab names.
const CHINESE_SHEET_NAMES = Object.freeze({
  "Plans": "產品方案",
  "Benefits": "保障項目",
  "Claim_Rules": "理賠規則",
  "Health_Program": "健康計劃",
  "Product_Content": "產品及旅程呈現",
  "Settings_Versions": "設定及版本",
  "OYS2_Sum_Assured_Adjustment": "愛伴航2保額調整"
});
function officialSheet_(name) {
  const book = book_();
  const translated = CHINESE_SHEET_NAMES[name];
  const current = translated ? book.getSheetByName(translated) : null;
  return current || book.getSheetByName(name);
}

function rawSheet_(name) {
  const sheet = officialSheet_(name);
  if (!sheet) throw new Error('Unknown sheet: ' + name);

  const values = sheet.getDataRange().getValues();
  if (!values.length) return { headers: [], rows: [] };

  const headers = values[0].map(function (value) {
    return String(value || '').trim();
  });

  const rows = values.slice(1).filter(function (row) {
    return row.some(function (value) {
      return value !== '' && value !== null;
    });
  });

  return {
    headers: headers,
    rows: rows
  };
}

function records_(name) {
  const raw = rawSheet_(name);

  return raw.rows.map(function (row, index) {
    const record = { __rowNumber: index + 2 };

    raw.headers.forEach(function (header, column) {
      if (header) record[header] = row[column];
    });

    return record;
  });
}

function headers_(name) {
  const raw = rawSheet_(name);
  const result = {};

  raw.headers.forEach(function (header, index) {
    if (header) result[header] = index + 1;
  });

  return result;
}

function settingsRecord_(key) {
  return records_('Settings_Versions').find(function (record) {
    return String(record.setting_key || '') === String(key);
  }) || null;
}

function semanticVersions_() {
  const result = {};

  records_('Settings_Versions').forEach(function (record) {
    const key = String(record.setting_key || '');

    if (key.indexOf('dataset_') === 0 && key.slice(-8) === '_version') {
      result[key] = String(record.setting_value || '');
    }
  });

  return result;
}

function nextSemanticVersion_(value) {
  const parts = String(value || '1.0.0')
    .split('.')
    .map(function (part) {
      return Number(part) || 0;
    });

  while (parts.length < 3) parts.push(0);

  parts[2] += 1;

  return parts.slice(0, 3).join('.');
}

function recordVersion_(record) {
  if (
    record.version === undefined ||
    record.version === null ||
    record.version === ''
  ) {
    throw new Error('Record has no technical version');
  }

  return String(record.version);
}

function nextRecordVersion_(value) {
  if (!/^\d+$/.test(String(value))) {
    throw new Error('Record version is not numeric');
  }

  return String(Number(value) + 1);
}

function readStructured_() {
  const data = {};

  CONFIG.DATA_SHEETS.forEach(function (name) {
    data[name] = records_(name).map(function (record) {
      const copy = Object.assign({}, record);
      delete copy.__rowNumber;
      return copy;
    });
  });

  data._meta = {
    versions: semanticVersions_()
  };

  return data;
}

// Owner confirmed: explicit 不適用 means normal premium (zero adjustment).
// Blank or other invalid cells remain unavailable.
function readOys2Adjustment_() {
  const sheet = officialSheet_('OYS2_Sum_Assured_Adjustment');
  if (!sheet) return null;
  const values = sheet.getDataRange().getValues();
  if (values.length < 8 || String(values[0][0]).trim() !== '原有保額（US$）' ||
      String(values[0][4]).trim() !== '調整值幣別' || String(values[0][5]).trim() !== 'USD' ||
      String(values[1][4]).trim() !== '美元兌港幣匯率' || Number(values[1][5]) !== 7.8 ||
      String(values[2][5]).trim() !== 'HKD' || Number(values[3][5]) !== 7800 ||
      ![10,18,25].every(function(n,i) { return String(values[0][i+1]).trim() === n+'年供'; })) return null;
  const edges = [10000,20000,40000,80000,130000,250000,500000];
  const rows = edges.map(function(min,i) {
    const label = String(values[i+1][0]).replace(/,/g,'').trim();
    const expected = i === 6 ? '500000或以上' : String(min)+'–'+String(edges[i+1]-1);
    if (label !== expected) throw new Error('Unexpected OYS2 adjustment band');
    const rate = function(v) {
      if (typeof v === 'string' && v.trim() === '不適用') return 0;
      return typeof v === 'number' && Number.isFinite(v) ? v : null;
    };
    return {minUsd:min,maxUsd:edges[i+1] || null,pay10:rate(values[i+1][1]),pay18:rate(values[i+1][2]),pay25:rate(values[i+1][3])};
  });
  return {status:'AVAILABLE',adjustmentCurrency:'USD',baseRateCurrency:'HKD',hkdPerUsd:7.8,rateBasisHkd:7800,bandMaxExclusive:true,rows:rows};
}

function readPremium_() {
  const result = {};
  Object.keys(CONFIG.PREMIUM_SHEETS).forEach(function (key) {
    const raw = rawSheet_(CONFIG.PREMIUM_SHEETS[key]);
    result[key] = [raw.headers].concat(raw.rows);
  });
  // A missing or malformed adjustment must not block the other premium tables.
  try { const adjustment = readOys2Adjustment_(); if (adjustment) result.OYS2_ADJUSTMENT = adjustment; } catch (_) {}
  return result;
}

function doGet(e) {
  try {
    const parameters = (e && e.parameter) || {};
    const action = String(parameters.action || 'all');

    if (action === 'health') {
      return json_(success_({
        status: 'ok',
        source: '危疾app info',
        versions: semanticVersions_()
      }));
    }

    if (action === 'all') {
      return json_(success_(readStructured_()));
    }

    if (action === 'premiumSheets') {
      return json_(success_(readPremium_()));
    }

    if (action === 'sheet') {
      const name = String(parameters.sheet || parameters.name || '');

      if (CONFIG.DATA_SHEETS.indexOf(name) === -1) {
        return failure_(
          'UNKNOWN_SHEET',
          'Sheet is not an allowed Official dataset'
        );
      }

      return json_(success_(
        records_(name).map(function (record) {
          delete record.__rowNumber;
          return record;
        })
      ));
    }

    return failure_('UNKNOWN_ACTION', 'Unsupported GET action');
  } catch (error) {
    return failure_(
      'READ_FAILED',
      String(error && error.message || error)
    );
  }
}

function platformRequest_(payload) {
  const response = UrlFetchApp.fetch(
    CONFIG.PLATFORM_VERIFY_ENDPOINT,
    {
      method: 'post',
      contentType: 'text/plain;charset=utf-8',
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    }
  );

  const status = response.getResponseCode();

  let result;

  try {
    result = JSON.parse(response.getContentText() || '{}');
  } catch (_) {
    result = {};
  }

  if (
    status < 200 ||
    status >= 300 ||
    result.success !== true
  ) {
    throw new Error('Platform authorization rejected');
  }

  return result;
}

function exchangeAdminSession_(request) {
  const launchTicket = String(request.launchTicket || '').trim();
  const launchNonce = String(request.launchNonce || '').trim();
  const browserProof = String(request.browserProof || '').trim();

  if (String(request.appId || '') !== CONFIG.APP_ID || !launchTicket || !launchNonce || !browserProof) {
    throw new Error('Invalid browser-bound Admin launch');
  }

  const result = platformRequest_({
    action: 'exchangeAdminSession',
    appId: CONFIG.APP_ID,
    launchTicket: launchTicket,
    launchNonce: launchNonce,
    browserProof: browserProof
  });
  const expiry = Date.parse(result.expiresAt || '');

  if (String(result.appId || '') !== CONFIG.APP_ID || result.contract !== 'ava-admin-session-v1' || typeof result.adminSessionProof !== 'string' || !result.adminSessionProof.trim() || !Number.isFinite(expiry) || expiry <= Date.now()) {
    throw new Error('Platform did not return a valid Admin session proof');
  }

  return {
    success: true,
    apiVersion: CONFIG.API_VERSION,
    appId: CONFIG.APP_ID,
    adminSessionProof: result.adminSessionProof,
    expiresAt: result.expiresAt,
    contract: result.contract
  };
}

function verifyAdminSession_(proof, operation) {
  proof = String(proof || '').trim();
  operation = String(operation || '').trim();
  if (!proof) throw new Error('adminSessionProof is required');
  if (!/^critical-illness:official-write:[A-Za-z0-9_]+$/.test(operation)) throw new Error('Invalid Official operation');

  const result = platformRequest_({ action: 'verifyAdminSession', appId: CONFIG.APP_ID, operation: operation, adminSessionProof: proof });
  const expiry = Date.parse(result.expiresAt || '');
  if (String(result.appId || '') !== CONFIG.APP_ID || String(result.operation || '') !== operation || result.contract !== 'ava-admin-session-v1' || !Number.isFinite(expiry) || expiry <= Date.now()) {
    throw new Error('Invalid or expired Admin session');
  }
  return result;
}

function validateValue_(field, value) {
  if (value !== null && typeof value === 'object') {
    throw new Error('Invalid value type: ' + field);
  }

  if (
    ['active', 'enabled'].indexOf(field) !== -1 &&
    typeof value !== 'boolean'
  ) {
    throw new Error(field + ' must be boolean');
  }

  if (
    field === 'sort_order' &&
    (!Number.isInteger(Number(value)) || Number(value) < 0)
  ) {
    throw new Error('sort_order must be a non-negative integer');
  }

  if (
    [
      'payout_percent',
      'shared_pool_percent',
      'payout_value',
      'interval_value',
      'max_payout',
      'max_claims',
      'max_months',
      'annual_fee',
      'effect_value'
    ].indexOf(field) !== -1 &&
    value !== '' &&
    isNaN(Number(value))
  ) {
    throw new Error(field + ' must be numeric');
  }
}

function validateFields_(dataset, fields, recordId) {
  const config = ADMIN_DATASETS[dataset];

  if (!config) {
    throw new Error('Dataset is not Admin-editable');
  }

  if (
    !fields ||
    typeof fields !== 'object' ||
    Array.isArray(fields)
  ) {
    throw new Error('Admin fields must be an object');
  }

  const keys = Object.keys(fields);

  if (!keys.length) {
    throw new Error('Admin fields cannot be empty');
  }

  keys.forEach(function (field) {
    if (
      PROTECTED_FIELDS.has(field) ||
      config.fields.indexOf(field) === -1 ||
      (dataset === 'Product_Content' && /^CI_JOURNEY_/.test(recordId) &&
       !(/^CI_JOURNEY_V2_P0[1-6]_/.test(recordId) && (field === 'title' || (/_CARD[1-4]$/.test(recordId) && field === 'sort_order'))))
    ) {
      throw new Error('Unknown or protected Admin field: ' + field);
    }

    validateValue_(field, fields[field]);
  });

  if (
    dataset === 'Settings_Versions' &&
    !/^dataset_(plans|benefits|claims|health|content|premium)_version$/
      .test(String(recordId || ''))
  ) {
    throw new Error(
      'Only dataset version records may be published through Admin write-back'
    );
  }
}

function findRecord_(dataset, recordId) {
  const config = ADMIN_DATASETS[dataset];

  const record = records_(dataset).find(function (item) {
    return String(item[config.id] || '') === String(recordId);
  });

  if (!record) {
    throw new Error('Record not found');
  }

  return record;
}

function bumpDatasetSemanticVersion_(dataset) {
  const key = CONFIG.DATASET_VERSION_KEYS[dataset];

  if (!key) return null;

  const record = settingsRecord_(key);

  if (!record) {
    throw new Error('Dataset version setting not found: ' + key);
  }

  const columns = headers_('Settings_Versions');
  const sheet = officialSheet_('Settings_Versions');
  const next = nextSemanticVersion_(record.setting_value);

  sheet
    .getRange(record.__rowNumber, columns.setting_value)
    .setValue(next);

  if (columns.updated_at) {
    sheet
      .getRange(record.__rowNumber, columns.updated_at)
      .setValue(new Date());
  }

  return next;
}

function sameValue_(actual, expected) {
  if (actual instanceof Date || expected instanceof Date) {
    const actualTime = actual instanceof Date ? actual.getTime() : NaN;
    const expectedTime = expected instanceof Date ? expected.getTime() : NaN;
    return Number.isFinite(actualTime) && Number.isFinite(expectedTime) && actualTime === expectedTime;
  }

  if (expected === null || expected === undefined) {
    return actual === null || actual === undefined || actual === '';
  }

  if (typeof expected === 'boolean') return actual === expected;
  if (typeof expected === 'number') return Number(actual) === expected;
  return String(actual) === String(expected);
}

function cellSnapshot_(sheetName, row, column) {
  const sheet = officialSheet_(sheetName);
  const range = sheet.getRange(row, column);

  return {
    sheet: sheetName,
    row: row,
    column: column,
    value: range.getValue(),
    formula: String(range.getFormula() || '')
  };
}

function restoreCellSnapshot_(snapshot) {
  const sheet = officialSheet_(snapshot.sheet);
  const range = sheet.getRange(snapshot.row, snapshot.column);

  if (snapshot.formula) {
    range.setFormula(snapshot.formula);
  } else {
    range.setValue(snapshot.value);
  }
}

function cellMatchesSnapshot_(snapshot) {
  const sheet = officialSheet_(snapshot.sheet);
  const range = sheet.getRange(snapshot.row, snapshot.column);
  const formula = String(range.getFormula() || '');

  if (formula !== snapshot.formula) return false;
  return snapshot.formula ? true : sameValue_(range.getValue(), snapshot.value);
}

function rollbackAdminMutation_(snapshots) {
  const result = {
    attempted: true,
    success: false,
    restoredCells: 0,
    error: null
  };

  try {
    snapshots.forEach(function (snapshot) {
      restoreCellSnapshot_(snapshot);
    });

    SpreadsheetApp.flush();

    snapshots.forEach(function (snapshot) {
      if (!cellMatchesSnapshot_(snapshot)) {
        throw new Error(
          'Rollback verification failed for ' + snapshot.sheet + '!R' + snapshot.row + 'C' + snapshot.column
        );
      }
    });

    result.success = true;
    result.restoredCells = snapshots.length;
    return result;
  } catch (error) {
    result.error = String(error && error.message || error);
    return result;
  }
}

function datasetVersionTarget_(dataset) {
  const key = CONFIG.DATASET_VERSION_KEYS[dataset];

  if (!key) return null;

  const record = settingsRecord_(key);

  if (!record) {
    throw new Error('Dataset version setting not found: ' + key);
  }

  const columns = headers_('Settings_Versions');

  if (!columns.setting_key || !columns.setting_value) {
    throw new Error('Settings_Versions schema is missing setting_key or setting_value');
  }

  return {
    key: key,
    record: record,
    columns: columns,
    sheet: officialSheet_('Settings_Versions')
  };
}

function validateAdminSheetSchema_(dataset, config, columns, fields, versionTarget) {
  if (!columns[config.id]) {
    throw new Error('Required record ID column is missing: ' + config.id);
  }

  if (!columns.version) {
    throw new Error('Technical record version column is missing');
  }

  Object.keys(fields).forEach(function (field) {
    if (!columns[field]) {
      throw new Error('Field does not exist in Sheet: ' + field);
    }
  });

  if (dataset !== 'Settings_Versions' && !versionTarget) {
    throw new Error('Dataset semantic version target is unavailable');
  }
}

function verifyPersistedAdminWrite_(dataset, recordId, fields, expectedVersion, fresh, datasetVersion) {
  const expectedNextVersion = nextRecordVersion_(expectedVersion);
  const mismatchedFields = Object.keys(fields).filter(function (field) {
    return !sameValue_(fresh[field], fields[field]);
  });

  if (mismatchedFields.length) {
    throw new Error('Read-after-write field verification failed: ' + mismatchedFields.join(', '));
  }

  if (String(fresh.version) !== expectedNextVersion) {
    throw new Error(
      'Read-after-write record version verification failed: expected ' + expectedNextVersion + ', got ' + String(fresh.version)
    );
  }

  if (dataset === 'Settings_Versions') {
    if (datasetVersion !== String(fresh.setting_value)) {
      throw new Error('Read-after-write dataset semantic version verification failed');
    }
  } else {
    const versionTarget = datasetVersionTarget_(dataset);
    const persistedVersion = String(findRecord_('Settings_Versions', versionTarget.key).setting_value || '');

    if (!datasetVersion || persistedVersion !== String(datasetVersion)) {
      throw new Error('Read-after-write dataset semantic version verification failed');
    }
  }

  if (!recordId || !fresh) {
    throw new Error('Read-after-write record verification failed');
  }
}

function adminUpdate_(request) {
  const dataset = String(request.dataset || '').trim();
  const config = ADMIN_DATASETS[dataset];

  if (!config) {
    throw new Error('Dataset is not Admin-editable');
  }

  if (String(request.appId || '') !== CONFIG.APP_ID) throw new Error('Wrong App ID');
  const operation = CONFIG.APP_ID + ':official-write:' + dataset;
  if (String(request.operation || '') !== operation) throw new Error('Wrong Official operation');
  verifyAdminSession_(request.adminSessionProof, operation);

  const recordId = String(request.recordId || '').trim();

  if (!recordId) {
    throw new Error('recordId is required');
  }

  const suppliedExpectedVersion = request.expectedVersion;

  if (
    suppliedExpectedVersion === undefined ||
    suppliedExpectedVersion === null ||
    suppliedExpectedVersion === ''
  ) {
    throw new Error('expectedVersion is required');
  }

  const expectedVersion = String(suppliedExpectedVersion);
  const fields = Object.assign(
    {},
    request.fields || request.patch || {}
  );

  validateFields_(dataset, fields, recordId);

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);

  let mutationStarted = false;
  let snapshots = [];

  try {
    const current = findRecord_(dataset, recordId);
    const actualVersion = recordVersion_(current);

    if (expectedVersion !== actualVersion) {
      throw new Error('Stale record version');
    }

    const sheet = officialSheet_(dataset);
    const columns = headers_(dataset);
    const versionTarget = datasetVersionTarget_(dataset);

    validateAdminSheetSchema_(dataset, config, columns, fields, versionTarget);

    snapshots = Object.keys(fields).map(function (field) {
      return cellSnapshot_(dataset, current.__rowNumber, columns[field]);
    });

    snapshots.push(cellSnapshot_(dataset, current.__rowNumber, columns.version));

    if (columns.updated_at) {
      snapshots.push(cellSnapshot_(dataset, current.__rowNumber, columns.updated_at));
    }

    if (versionTarget) {
      snapshots.push(cellSnapshot_('Settings_Versions', versionTarget.record.__rowNumber, versionTarget.columns.setting_value));

      if (versionTarget.columns.updated_at) {
        snapshots.push(cellSnapshot_('Settings_Versions', versionTarget.record.__rowNumber, versionTarget.columns.updated_at));
      }
    }

    mutationStarted = true;

    Object.keys(fields).forEach(function (field) {
      sheet
        .getRange(current.__rowNumber, columns[field])
        .setValue(fields[field]);
    });

    sheet
      .getRange(current.__rowNumber, columns.version)
      .setValue(nextRecordVersion_(actualVersion));

    if (columns.updated_at) {
      sheet
        .getRange(current.__rowNumber, columns.updated_at)
        .setValue(new Date());
    }

    const datasetVersion =
      dataset === 'Settings_Versions'
        ? String(fields.setting_value === undefined ? current.setting_value : fields.setting_value)
        : bumpDatasetSemanticVersion_(dataset);

    SpreadsheetApp.flush();

    const fresh = findRecord_(dataset, recordId);
    verifyPersistedAdminWrite_(dataset, recordId, fields, actualVersion, fresh, datasetVersion);
    delete fresh.__rowNumber;

    return success_({
      dataset: dataset,
      record: fresh,
      recordVersion: String(fresh.version),
      datasetVersion: datasetVersion,
      authoritative: true,
      readAfterWrite: true,
      persisted: true,
      verifiedFields: Object.keys(fields),
      rollback: {
        attempted: false,
        success: true
      }
    });
  } catch (error) {
    if (mutationStarted) {
      const rollback = rollbackAdminMutation_(snapshots);

      if (!rollback.success) {
        const rollbackError = new Error(
          'Official write failed and rollback failed: ' + rollback.error
        );
        rollbackError.code = 'ROLLBACK_FAILED';
        rollbackError.details = {
          rollback: rollback,
          originalError: String(error && error.message || error)
        };
        throw rollbackError;
      }

      const rolledBackError = new Error(
        'Official write failed; all changed cells were rolled back: ' + String(error && error.message || error)
      );
      rolledBackError.code = 'WRITE_ROLLED_BACK';
      rolledBackError.details = {
        rollback: rollback,
        originalError: String(error && error.message || error)
      };
      throw rolledBackError;
    }

    throw error;
  } finally {
    lock.releaseLock();
  }
}

/*
 * Firebase authorization bridge contract.
 *
 * The browser never receives the broker secret or a service account. The
 * deployment owner must configure these Script Properties after the Firebase
 * Auth/Storage Rules contract has been reviewed:
 *   CI_FIREBASE_AUTH_BROKER_URL
 *   CI_FIREBASE_AUTH_BROKER_SECRET
 *
 * The preferred broker is responsible for issuing a short-lived Firebase
 * custom token with either avaAdmin=true or the exact avaUserScope claim.
 * This GAS layer verifies the existing AVA Admin proof before forwarding an
 * Admin request; User binding proof verification remains server-side in the
 * broker.
 *
 * A direct Admin-only fallback is also supported when the existing AVA GAS
 * deployment is configured with these Script Properties:
 *   CI_FIREBASE_SERVICE_ACCOUNT_EMAIL
 *   CI_FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY
 * The private key is read only on the server and is never returned to the
 * browser. Direct User grants remain broker-only because this GAS layer does
 * not independently verify the canonical AVA User binding proof.
 */
function base64Url_(value) {
  const bytes = typeof value === 'string'
    ? Utilities.newBlob(value).getBytes()
    : value;

  return Utilities
    .base64EncodeWebSafe(bytes)
    .replace(/=+$/g, '');
}

function firebaseServiceAccount_(properties) {
  const email = String(properties.getProperty('CI_FIREBASE_SERVICE_ACCOUNT_EMAIL') || '').trim();
  const privateKey = String(properties.getProperty('CI_FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY') || '').trim();

  if (!email || !/@/.test(email) || !privateKey || privateKey.indexOf('PRIVATE KEY') === -1) {
    return null;
  }

  return { email: email, privateKey: privateKey };
}

function issueDirectFirebaseAdminToken_(properties) {
  const serviceAccount = firebaseServiceAccount_(properties);

  if (!serviceAccount) {
    const error = new Error('Firebase custom-token service account is not configured');
    error.code = 'FIREBASE_AUTH_CONFIGURATION_REQUIRED';
    throw error;
  }

  const issuedAt = Math.floor(Date.now() / 1000);
  const expiresAt = issuedAt + 900;
  const header = base64Url_(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const payload = base64Url_(JSON.stringify({
    iss: serviceAccount.email,
    sub: serviceAccount.email,
    aud: CONFIG.FIREBASE_CUSTOM_TOKEN_AUDIENCE,
    iat: issuedAt,
    exp: expiresAt,
    uid: CONFIG.APP_ID + ':admin',
    claims: { avaAdmin: true }
  }));
  const unsigned = header + '.' + payload;
  const signature = Utilities.computeRsaSha256Signature(unsigned, serviceAccount.privateKey);

  return {
    firebaseCustomToken: unsigned + '.' + base64Url_(signature),
    expiresAt: new Date(expiresAt * 1000).toISOString(),
    claims: { avaAdmin: true },
    provider: 'gas-service-account-custom-token'
  };
}

function issueFirebaseAuthorization_(request) {
  if (String(request.appId || '') !== CONFIG.APP_ID) throw new Error('Wrong App ID');

  const mode = String(request.mode || '').toLowerCase();
  if (['admin', 'user'].indexOf(mode) === -1) throw new Error('Unsupported Firebase authorization mode');

  if (mode === 'admin') {
    verifyAdminSession_(request.adminSessionProof, CONFIG.APP_ID + ':official-write:Product_Content');
  } else {
    const binding = request.userBinding || {};
    if (!/^[A-Za-z0-9_-]{8,128}$/.test(String(binding.opaqueUserScope || '')) || !String(binding.bindingProof || '').trim()) {
      throw new Error('Canonical AVA User binding proof is required');
    }
  }

  const properties = PropertiesService.getScriptProperties();
  const brokerUrl = String(properties.getProperty('CI_FIREBASE_AUTH_BROKER_URL') || '').trim();
  const brokerSecret = String(properties.getProperty('CI_FIREBASE_AUTH_BROKER_SECRET') || '').trim();

  if (!brokerUrl || !brokerSecret) {
    if (mode === 'admin' && firebaseServiceAccount_(properties)) {
      const directGrant = issueDirectFirebaseAdminToken_(properties);
      return success_({
        firebaseCustomToken: directGrant.firebaseCustomToken,
        expiresAt: directGrant.expiresAt,
        claims: directGrant.claims,
        contract: 'ava-ci-storage-v1',
        provider: directGrant.provider
      });
    }

    const error = new Error('Firebase authorization broker is not configured');
    error.code = 'FIREBASE_AUTH_CONFIGURATION_REQUIRED';
    throw error;
  }

  const payload = {
    appId: CONFIG.APP_ID,
    contract: 'ava-ci-storage-v1',
    mode: mode,
    claims: mode === 'admin'
      ? { avaAdmin: true }
      : { avaUserScope: String(request.userBinding.opaqueUserScope) },
    bindingProof: mode === 'user' ? String(request.userBinding.bindingProof) : undefined
  };

  const response = UrlFetchApp.fetch(brokerUrl, {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + brokerSecret },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  });
  const status = response.getResponseCode();
  let result = {};
  try { result = JSON.parse(response.getContentText() || '{}'); } catch (_) { result = {}; }

  if (status < 200 || status >= 300 || result.success !== true) {
    const error = new Error('Firebase authorization broker rejected the request');
    error.code = 'FIREBASE_AUTH_BROKER_REJECTED';
    throw error;
  }

  const token = String(result.firebaseCustomToken || '').trim();
  const expiresAt = Date.parse(result.expiresAt || '');
  const claims = result.claims || {};
  if (!token || !Number.isFinite(expiresAt) || expiresAt <= Date.now()) throw new Error('Firebase broker returned an invalid short-lived grant');
  if (mode === 'admin' && claims.avaAdmin !== true) throw new Error('Firebase broker returned no Admin claim');
  if (mode === 'user' && claims.avaUserScope !== String(request.userBinding.opaqueUserScope)) throw new Error('Firebase broker returned the wrong User scope');

  return success_({
    firebaseCustomToken: token,
    expiresAt: result.expiresAt,
    claims: claims,
    contract: 'ava-ci-storage-v1',
    provider: 'approved-server-side-broker'
  });
}

function doPost(e) {
  const request = requestBody_(e);

  if (!request) {
    return failure_(
      'INVALID_JSON',
      'Request body must be valid JSON'
    );
  }

  try {
    const action = String(request.action || '').trim();

    if (action === 'exchangeAdminSession') {
      return json_(exchangeAdminSession_(request));
    }

    if (action === 'issueFirebaseAuthorization') {
      return json_(issueFirebaseAuthorization_(request));
    }

    if (action === 'adminUpdate') {
      return json_(adminUpdate_(request));
    }

    return failure_(
      'UNKNOWN_ACTION',
      'Unsupported POST action'
    );
  } catch (error) {
    const message = String(error && error.message || error);

    if (error && error.code === 'ROLLBACK_FAILED') {
      return failure_('ROLLBACK_FAILED', message, error.details || null);
    }

    if (error && error.code === 'WRITE_ROLLED_BACK') {
      return failure_('WRITE_ROLLED_BACK', message, error.details || null);
    }

    if (error && error.code === 'FIREBASE_AUTH_CONFIGURATION_REQUIRED') {
      return failure_('FIREBASE_AUTH_CONFIGURATION_REQUIRED', message);
    }

    if (error && error.code === 'FIREBASE_AUTH_BROKER_REJECTED') {
      return failure_('FIREBASE_AUTH_BROKER_REJECTED', message);
    }

    if (/session|proof|authorization|platform/i.test(message)) {
      return failure_('ADMIN_UNAUTHORIZED', message);
    }

    if (/stale|version/i.test(message)) {
      return failure_('STALE_WRITE', message);
    }

    if (
      /protected|allowlist|editable|field|dataset|record|patch|expected|numeric|boolean/i
        .test(message)
    ) {
      return failure_('ADMIN_WRITE_REJECTED', message);
    }

    return failure_('REQUEST_FAILED', message);
  }
}

// Owner-run, idempotent migration for the P04 default title. Existing customized
// titles are preserved. Deploy the updated code to the existing deployment.
function updateCriticalJourneyP04Title() {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const record = findRecord_('Product_Content', 'CI_JOURNEY_V2_P04_TITLE');
    const oldTitle = '現有財務資料';
    const newTitle = '如果暫時未能工作，現有安排可以讓你安心休養嗎？';
    if (record.title === newTitle) return 'Already current';
    if (record.title !== oldTitle) return 'Custom title preserved';
    const sheet = officialSheet_('Product_Content');
    const columns = headers_('Product_Content');
    sheet.getRange(record.__rowNumber, columns.title).setValue(newTitle);
    bumpDatasetSemanticVersion_('Product_Content');
    SpreadsheetApp.flush();
    return 'P04 title updated';
  } finally {
    lock.releaseLock();
  }
}
