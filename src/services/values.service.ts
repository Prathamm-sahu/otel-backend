import {
  client as clickhouse,
  TABLES,
  getTableColumns,
  commonColumns,
} from '@km/common';
import moment from 'moment/moment';
import ClickFluent from '../utils/ClickFluent';
import queryBuilder from '../utils/queryBuilder';

export const getValues = async (
  dataset,
  { key, type, filters, workspaceId, from, to, query },
) => {
  let table;
  const metricTable: any = getTableColumns(TABLES.METRICS);
  const isMetricDs = dataset === TABLES.METRICS;
  const returnMetricType = key === metricTable.metric;
  if (isMetricDs) {
    table = returnMetricType ? TABLES.METRICS_V2 : TABLES.METRIC_LABELS;
  } else {
    table = dataset;
  }

  const builder = new ClickFluent();
  const fieldName = queryBuilder.getField(table, key, type);

  const ONE_DAY_MS = 86400000;
  const timeRange = to - from;

  if (!timeRange || timeRange < 0 || timeRange > ONE_DAY_MS) {
    from = moment.utc().subtract(1, 'day').valueOf();
    to = moment.utc().valueOf();
  }

  const fromDateString = ClickFluent.toDateString(+from);
  const toDateString = ClickFluent.toDateString(+to);

  const otherFilters =
    filters?.map((filter) => ({
      column: { ...queryBuilder.getField(table, filter.field, filter.type) },
      value: filter.value,
      operator: filter.operator,
      type: filter.type,
    })) ?? [];

  const selects = [
    {
      column: `ifNull(toString(${fieldName.column}), '')`,
      field: fieldName.field,
      alias: 'key',
      type: fieldName.type,
    },
    { column: `COUNT(key)`, alias: 'total' },
  ];

  if (returnMetricType) {
    selects.push({
      column: `anyLast(${metricTable.instrument})`,
      alias: 'metricType',
    });
    selects.push({
      column: `anyLast(${metricTable.unit})`,
      alias: 'unit',
    });
    selects.push({
      column: `anyLast(${metricTable.temporality})`,
      alias: 'temporality',
    });
  }

  const qb = builder
    .select(selects)
    .from(table)
    .where([
      {
        column: { column: commonColumns.workspaceId },
        value: workspaceId,
        operator: '=',
      },
      {
        column: { column: commonColumns.timestamp },
        value: fromDateString,
        operator: '>',
      },
      {
        column: { column: commonColumns.timestamp },
        value: toDateString,
        operator: '<',
      },
      ...otherFilters,
    ])
    .having([{ column: { column: 'key' }, operator: '!=', value: '' }])
    .groupBy(['key'])
    .orderBy(['total DESC'])
    .limit(100);

  if (query) {
    qb.where([
      { column: { column: 'key' }, operator: 'CONTAINS', value: query },
    ]);
  }

  const qs = qb.build();
  const queryParams = qb.getQueryParams();

  // console.log(qs, queryParams);
  const result = await clickhouse.query({
    query: qs,
    format: 'JSONEachRow',
    query_params: queryParams,
  });
  const data = (await result.json()) as any[];

  return {
    key,
    type,
    values: data
      .map((item) => ({
        value: item.key,
        count: Number(item.total),
        metricType: item.metricType,
        unit: item.unit,
        temporality: item.temporality,
      }))
      .filter((item) => item.value !== ''),
  };
};
