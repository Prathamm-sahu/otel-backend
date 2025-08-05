import {
  TABLES,
  commonColumns,
  getTableColumns,
  client as clickhouse,
} from '@km/common';
import partition from 'lodash/partition';
import { AGGREGATION, dataTypes, queryableRootFields } from '../constants';
import ClickFluent from './ClickFluent';
import queryBuilder from './queryBuilder';

const partitionFilters = (filters) => {
  const [attrFilters, nonAttrFilters] = partition(
    filters || [],
    (filter) => filter.type === dataTypes.STRING,
  );
  return { attrFilters, nonAttrFilters };
};

export const getMetricKeys = async (params) => {
  const { attrFilters, nonAttrFilters } = partitionFilters(params.filters);
  const metricTable: any = getTableColumns(TABLES.METRICS);

  const qb1 = new ClickFluent();
  const qb2 = new ClickFluent();

  qb1.select([{ column: `DISTINCT ${metricTable.fingerprint}` }]);
  qb1.from(TABLES.METRICS_V2);
  queryBuilder.addFilters(qb1, { ...params, filters: nonAttrFilters });
  const tsQueryParams = qb1.getQueryParams();

  qb2.select([
    {
      column: `DISTINCT arrayJoin(${commonColumns.string_keys})`,
      alias: 'keys',
    },
  ]);
  qb2.from(TABLES.METRIC_LABELS);
  queryBuilder.addFilters(qb2, { ...params, filters: attrFilters }, false);
  qb2.where([
    {
      column: { column: metricTable.fingerprint },
      operator: 'IN',
      value: qb1,
    },
  ]);
  if (params.query) {
    qb2.where([
      {
        column: { column: 'keys' },
        operator: 'CONTAINS',
        value: params.query,
      },
    ]);
  }
  qb2.orderBy(['length(keys) asc', 'keys asc']);
  qb2.limit(100);
  const labelsQuery = qb2.build();
  const labelsQueryParams = qb2.getQueryParams();
  const queryParams = { ...tsQueryParams, ...labelsQueryParams };

  const result = (await clickhouse
    .query({
      query: labelsQuery,
      format: 'JSONEachRow',
      query_params: queryParams,
    })
    .then((r) => r.json())) as any[];

  const rootKeys = queryableRootFields[TABLES.METRICS];
  return [
    { type: 'string', keys: result.map((r) => r.keys) },
    { type: 'root', keys: rootKeys },
  ];
};

export const getMetricValues = async (params) => {
  const { attrFilters, nonAttrFilters } = partitionFilters(params.filters);
  const metricTable: any = getTableColumns(TABLES.METRICS);

  const { key, type, query } = params;
  let queryString, queryParams;

  if (
    [
      metricTable.metric,
      metricTable.serviceName,
      metricTable.datasource,
    ].includes(key)
  ) {
    const returnMetricType = key === metricTable.metric;
    const qb = new ClickFluent();
    qb.select([
      { column: key, alias: 'value' },
      { column: `COUNT(value)`, alias: 'total' },
    ]);

    if (returnMetricType) {
      qb.addSelects([
        { column: `anyLast(${metricTable.instrument})`, alias: 'metricType' },
        { column: `anyLast(${metricTable.temporality})`, alias: 'temporality' },
        { column: `anyLast(${metricTable.unit})`, alias: 'unit' },
      ]);
    }
    qb.from(TABLES.METRICS_V2);
    queryBuilder.addFilters(qb, { ...params, filters: nonAttrFilters });

    if (query) {
      qb.where([
        { column: { column: 'value' }, operator: 'CONTAINS', value: query },
      ]);
    }

    qb.having([{ column: { column: 'value' }, operator: '!=', value: '' }]);
    qb.groupBy(['value']);
    qb.orderBy(['total DESC']);
    qb.limit(100);
    queryString = qb.build();
    queryParams = qb.getQueryParams();
  } else {
    const qb1 = new ClickFluent();
    const qb2 = new ClickFluent();

    qb1.select([{ column: `DISTINCT ${metricTable.fingerprint}` }]);
    qb1.from(TABLES.METRICS_V2);
    queryBuilder.addFilters(qb1, { ...params, filters: nonAttrFilters });
    const tsQueryParams = qb1.getQueryParams();

    const fieldName = queryBuilder.getField(TABLES.METRIC_LABELS, key, type);
    const selects = [
      {
        column: `ifNull(toString(${fieldName.column}), '')`,
        field: fieldName.field,
        alias: 'value',
        type: fieldName.type,
      },
      { column: `COUNT(value)`, alias: 'total' },
    ];
    qb2.select(selects);
    qb2.from(TABLES.METRIC_LABELS);
    queryBuilder.addFilters(qb2, { ...params, filters: attrFilters }, false);
    qb2.having([{ column: { column: 'value' }, operator: '!=', value: '' }]);
    qb2.groupBy(['value']);
    qb2.orderBy(['total DESC']);
    qb2.limit(100);
    qb2.where([
      {
        column: { column: metricTable.fingerprint },
        operator: 'IN',
        value: qb1,
      },
    ]);
    const labelsQuery = qb2.build();
    const labelsQueryParams = qb2.getQueryParams();

    queryString = labelsQuery;
    queryParams = { ...tsQueryParams, ...labelsQueryParams };
  }

  const result = (await clickhouse
    .query({
      query: queryString,
      format: 'JSONEachRow',
      query_params: queryParams,
    })
    .then((r) => r.json())) as any[];

  return {
    key,
    type,
    values: result
      .map((item) => ({
        value: item.value,
        count: Number(item.total),
        metricType: item.metricType,
        unit: item.unit,
        temporality: item.temporality,
      }))
      .filter((item) => item.value !== ''),
  };
};

export const getMetricsQuery = (params: any, aggregations: any[]) => {
  const { attrFilters, nonAttrFilters } = partitionFilters(params.filters);
  const metric = params.aggregation?.metric || params.aggregations?.[0].metric;
  if (!metric) {
    throw new Error('No metric provided');
  }

  const metricTable: any = getTableColumns(TABLES.METRICS);

  const qb1 = new ClickFluent();
  const qb2 = new ClickFluent();

  qb1.from(TABLES.METRICS_V2);
  qb2.from(TABLES.METRIC_LABELS);

  const { temporality } = aggregations[0];
  const isCumulative = temporality === AGGREGATION.CUMULATIVE;
  qb1.select([
    {
      column: isCumulative ? `MAX(${metricTable.value})` : metricTable.value,
      alias: 'value',
    },

    {
      column: isCumulative
        ? `toStartOfInterval(${metricTable.timestamp}, INTERVAL _field SECOND)`
        : metricTable.timestamp,
      field: isCumulative ? params.interval || 60 : undefined,
      alias: 'timestamp',
      type: dataTypes.NUMBER,
    },
    { column: metricTable.fingerprint },
    { column: metricTable.serviceName },
    { column: metricTable.datasource },
    {
      column: isCumulative
        ? `anyLast(${metricTable.histogram})`
        : metricTable.histogram,
      alias: metricTable.histogram,
    },
  ]);

  const hasMetricGroupBy = (params.groupBy || []).some(
    (gb) => gb.field === metricTable.metric && gb.type === 'root',
  );
  if (hasMetricGroupBy) {
    qb1.addSelects([{ column: metricTable.metric }]);
  }

  if (isCumulative) {
    qb1.groupBy([
      metricTable.timestamp,
      metricTable.fingerprint,
      metricTable.datasource,
      metricTable.serviceName,
    ]);
    if (hasMetricGroupBy) {
      qb1.groupBy([metricTable.metric]);
    }
  }

  qb2.select([{ column: `DISTINCT ON (${metricTable.fingerprint}) *` }]);
  queryBuilder.addFilters(qb1, { ...params, filters: nonAttrFilters });
  queryBuilder.addFilters(qb2, { ...params, filters: attrFilters }, false);

  const tsQuery = qb1.build();
  const tsQueryParams = qb1.getQueryParams();
  const labelsQuery = qb2.build();
  const labelsQueryParams = qb2.getQueryParams();

  const {
    string_keys,
    string_values,
    number_keys,
    number_values,
    bool_keys,
    bool_values,
  } = commonColumns;

  return {
    query: `(SELECT metrics.*, labels.${string_keys}, labels.${string_values}, labels.${number_keys}, labels.${number_values}, labels.${bool_keys}, labels.${bool_values} FROM (${tsQuery}) AS metrics INNER JOIN (${labelsQuery}) AS labels USING ${metricTable.fingerprint})`,
    params: { ...tsQueryParams, ...labelsQueryParams },
  };
};
