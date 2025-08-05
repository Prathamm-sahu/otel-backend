import { TABLES } from './tables';
export const commonColumns = {
  workspaceId: 'workspaceId',
  datasource: 'datasource',
  timestamp: 'timestamp',
  serviceName: 'serviceName',
  string_keys: 'string_keys',
  string_values: 'string_values',
  number_keys: 'number_keys',
  number_values: 'number_values',
  bool_keys: 'bool_keys',
  bool_values: 'bool_values',
};

const traceTable = {
  traceId: 'traceId',
  spanId: 'spanId',
  parentSpanId: 'parentSpanId',
  startTime: 'startTime',
  endTime: 'endTime',
  duration: 'duration',
  eventName: 'events.name',
  eventTime: 'events.timestamp',
  eventAttributes: 'events.attributes',
  linkTraceId: 'links.traceId',
  linkSpanId: 'links.spanId',
  linkTraceState: 'links.traceState',
  linkAttributes: 'links.attributes',
  groupId: 'groupId',
  ...commonColumns,
};

// columns from metrics and metric_labels tables are combined here
const metricTable = {
  instrument: 'instrument',
  metric: 'metric',
  value: 'value',
  unit: 'unit',
  fingerprint: 'fingerprint',
  temporality: 'temporality',
  histogram: 'histogram',
  ...commonColumns,
};

const logTable = {
  id: 'id',
  traceId: 'traceId',
  spanId: 'spanId',
  message: 'message',
  severity: 'severity',
  groupId: 'groupId',
  ...commonColumns,
};

const rumSessionRecorderTable = {
  workspaceId: 'workspaceId',
  serviceName: 'serviceName',
  body: 'body',
  rumSessionId: 'rumSessionId',
  timestamp: 'timestamp',
};

const rumSessionTracesTable = {
  workspaceId: 'workspaceId',
  serviceName: 'serviceName',
  rumSessionId: 'rumSessionId',
  timestamp: 'timestamp',
  origin: 'origin',
  route: 'route',
  search: 'search',
  name: 'name',
  component: 'component',
  eventType: 'eventType',
  resource: 'resource',
  httpMethod: 'httpMethod',
  statusCode: 'statusCode',
  kind: 'kind',
  environment: 'environment',
  userId: 'userId',
  userEmail: 'userEmail',
  lcp: 'lcp',
  fid: 'fid',
  inp: 'inp',
  cls: 'cls',
  browser: 'browser',
  browserVersion: 'browserVersion',
  country: 'country',
  city: 'city',
  os: 'os',
  osVersion: 'osVersion',
  targetXPath: 'targetXPath',
  device: 'device',
  deviceType: 'deviceType',
  networkResponseTime: 'networkResponseTime',
  groupId: 'groupId',
  duration: 'duration',
  traceId: 'traceId',
  spanId: 'spanId',
  parentSpanId: 'parentSpanId',
  startTime: 'startTime',
  endTime: 'endTime',
  appVersion: 'appVersion',
  eventName: 'events.name',
  eventTime: 'events.timestamp',
  eventAttributes: 'events.attributes',
  linkTraceId: 'links.traceId',
  linkSpanId: 'links.spanId',
  linkTraceState: 'links.traceState',
  linkAttributes: 'links.attributes',
  string_keys: 'string_keys',
  string_values: 'string_values',
  number_keys: 'number_keys',
  number_values: 'number_values',
  bool_keys: 'bool_keys',
  bool_values: 'bool_values',
};

const TablesColumns = {
  [TABLES.METRICS]: metricTable,
  [TABLES.TRACES]: traceTable,
  [TABLES.LOGS]: logTable,
  [TABLES.METRICS_V2]: metricTable,
  [TABLES.METRIC_LABELS]: metricTable,
  [TABLES.RUM_SESSION_RECORDER]: rumSessionRecorderTable,
  [TABLES.RUM_SESSION_TRACES]: rumSessionTracesTable,
  [TABLES.RUM_PAGES]: rumSessionTracesTable,
};

export const getTableColumns = (table) => {
  return TablesColumns[table];
};

export const hasColumn = (table, column) => {
  const columns = getTableColumns(table);
  return Object.values(columns).includes(column);
};
