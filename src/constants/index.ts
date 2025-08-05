import { getTableColumns, TABLES } from '@km/common';

const traceTable: any = getTableColumns(TABLES.TRACES);
const metricTable: any = getTableColumns(TABLES.METRICS);
const logTable: any = getTableColumns(TABLES.LOGS);

export const keyFieldMap = {
  string: traceTable.string_keys,
  number: traceTable.number_keys,
  bool: traceTable.bool_keys,
};

export const valueFieldMap = {
  string: traceTable.string_values,
  number: traceTable.number_values,
  bool: traceTable.bool_values,
};

export const operatorMap = {
  comparison: ['=', '!=', '>', '<', '>=', '<='],
  membership: {
    EXISTS: 'EXISTS', // field exists
    NOT_EXISTS: 'NOT_EXISTS', // field does not exists
    IN: 'IN', // field value is in the list of values
    NOT_IN: 'NOT_IN', // field value is not in the list of values
    CONTAINS: 'CONTAINS', // string field contains the value. case insensitive
    NOT_CONTAINS: 'NOT_CONTAINS', // string field does not contain the value. case insensitive
    STARTS_WITH: 'STARTS_WITH', // string field starts with the value. case insensitive
  },
};

export const dataTypes = {
  STRING: 'string',
  NUMBER: 'number',
  BOOL: 'bool',
  ROOT: 'root',
};

export const aggregateFunctions = {
  AVG: 'AVG',
  SUM: 'SUM',
  MIN: 'MIN',
  MAX: 'MAX',
  COUNT: 'COUNT',
  COUNT_DISTINCT: 'COUNT_DISTINCT',
  P05: 'P05',
  P10: 'P10',
  P20: 'P20',
  P25: 'P25',
  P50: 'P50',
  P75: 'P75',
  P90: 'P90',
  P95: 'P95',
  P99: 'P99',
  MEDIAN: 'median',
  RATE: 'RATE',
  ANY: 'any',
  FIRST: 'FIRST',
  LAST: 'LAST',
};

export const INSTRUMENT = {
  GAUGE: 'Gauge',
  SUM: 'Sum',
  HISTOGRAM: 'Histogram',
  EXP_HISTOGRAM: 'ExponentialHistogram',
  SUMMARY: 'Summary',
};

export const AGGREGATION = {
  DELTA: 'Delta',
  CUMULATIVE: 'Cumulative',
};

export const queryableRootFields = {
  [TABLES.TRACES]: [
    traceTable.serviceName,
    traceTable.spanId,
    traceTable.traceId,
    traceTable.parentSpanId,
    traceTable.duration,
    traceTable.datasource,
    traceTable.groupId,
  ],
  [TABLES.METRICS]: [
    metricTable.serviceName,
    metricTable.metric,
    metricTable.datasource,
  ],
  [TABLES.LOGS]: [
    logTable.timestamp,
    logTable.serviceName,
    logTable.severity,
    logTable.datasource,
  ],
};

export const orderMap = {
  ASC: 'asc',
  DESC: 'desc',
};

export const errorMessage = 'There was an error running the query';

export const TIMESERIES_DATA_POINTS_LIMIT = 10000;