import { TABLES, client as clickhouse, commonColumns } from '@km/common';
import moment from 'moment/moment';
import ClickFluent from '../utils/ClickFluent';
import queryBuilder from '../utils/queryBuilder';
import { dataTypes, queryableRootFields } from '../constants';

const mapKeys = (result) => result.map((i) => i.keys);

const getKeysOfType = (table, type, workspaceId, from, to, query, filters) => {
  const isMetricDs = table === TABLES.METRICS;
  const builder = new ClickFluent();
  const { workspaceId: wkspcCol, timestamp } = commonColumns;
  builder
    .select([
      {
        column: `distinct arrayJoin(${type})`,
        alias: 'keys',
      },
    ])
    .from(isMetricDs ? TABLES.METRIC_LABELS : table)
    .where([
      {
        column: { column: wkspcCol },
        operator: '=',
        value: workspaceId,
      },
      {
        column: { column: timestamp },
        operator: '>',
        value: from,
      },
      {
        column: { column: timestamp },
        operator: '<',
        value: to,
      },
    ])
    .orderBy(['length(keys) asc', 'keys asc'])
    .limit(100);

  if (query) {
    builder.where([
      {
        column: { column: 'keys' },
        operator: 'CONTAINS',
        value: query,
      },
    ]);
  }

  const otherFilters = (filters || []).map((filter) => ({
    column: {
      ...queryBuilder.getField(table, filter.field, filter.type),
    },
    value: filter.value,
    operator: filter.operator,
    type: filter.type,
  }));
  if (otherFilters.length) {
    builder.where(otherFilters);
  }

  const qs = builder.build();
  const queryParams = builder.getQueryParams();

  // console.log(qs, queryParams);

  return clickhouse
    .query({
      query: qs,
      format: 'JSONEachRow',
      query_params: queryParams,
    })
    .then((r) => r.json());
};

export const getKeys = async (
  table,
  { from, to, type, workspaceId, query, filters },
) => {
  const ONE_DAY_MS = 86400000;
  const timeRange = +to - +from;

  if (!timeRange || timeRange < 0 || timeRange > ONE_DAY_MS) {
    from = moment.utc().subtract(1, 'day').valueOf();
    to = moment.utc().valueOf();
  }

  const fromDateString = ClickFluent.toDateString(+from);
  const toDateString = ClickFluent.toDateString(+to);

  if (type) {
    const result = await getKeysOfType(
      table,
      `${type}_keys`,
      workspaceId,
      fromDateString,
      toDateString,
      query,
      filters,
    );
    return [{ type, keys: mapKeys(result) }];
  }

  const [stringResult, numberResult, boolResult] = await Promise.all([
    getKeysOfType(
      table,
      'string_keys',
      workspaceId,
      fromDateString,
      toDateString,
      query,
      filters,
    ),
    getKeysOfType(
      table,
      'number_keys',
      workspaceId,
      fromDateString,
      toDateString,
      query,
      filters,
    ),
    getKeysOfType(
      table,
      'bool_keys',
      workspaceId,
      fromDateString,
      toDateString,
      query,
      filters,
    ),
  ]);

  const rootKeys = queryableRootFields[table];

  return [
    { type: 'string', keys: mapKeys(stringResult) },
    { type: 'number', keys: mapKeys(numberResult) },
    { type: 'bool', keys: mapKeys(boolResult) },
    { type: 'root', keys: rootKeys },
  ];
};
