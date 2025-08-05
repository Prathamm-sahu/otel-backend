import {
  client as clickhouse,
  commonColumns,
  getTableColumns,
  TABLES,
} from '@km/common';
import queryBuilder from '../utils/queryBuilder';
import ClickFluent, { Select } from '../utils/ClickFluent';
import { renameRows } from '../utils/formatter';

const logTable: any = getTableColumns(TABLES.LOGS);

const SELECTS = [
  logTable.id,
  logTable.datasource,
  logTable.traceId,
  logTable.spanId,
  logTable.groupId,
  logTable.timestamp,
  logTable.severity,
  logTable.serviceName,
  `MAP_FROM_ARRAYS(${logTable.string_keys}, ${logTable.string_values}) as stringAttributes`,
  `MAP_FROM_ARRAYS(${logTable.number_keys}, ${logTable.number_values}) as numberAttributes`,
  `MAP_FROM_ARRAYS(${logTable.bool_keys}, ${logTable.bool_values}) as boolAttributes`,
];

const formatLogs = (rows, isCustomSelect: boolean = false) => {
  return rows.map((row) => {
    const { stringAttributes, boolAttributes, numberAttributes, ...rest } = row;
    const attr = !isCustomSelect ? {
      ...stringAttributes,
      ...numberAttributes,
      ...boolAttributes,
    } : undefined;
    return {
      ...rest,
      attributes: attr,
    };
  });
};

function createCursor(row) {
  return Buffer.from(
    JSON.stringify({
      id: row.id,
      timestamp: row.timestamp,
    }),
  ).toString('base64');
}

function decodeCursor(encodedCursor) {
  const decodedData = Buffer.from(encodedCursor, 'base64').toString('utf-8');
  return JSON.parse(decodedData) as { id: string; timestamp: string };
}

export const queryLogs = async (params) => {
  const {
    workspaceId,
    filters,
    query,
    orderBy = [],
    columns = [],
    page = 1,
    limit = 20,
  } = params;
  const from = ClickFluent.toDateString(params.from);
  const to = ClickFluent.toDateString(params.to);

  let selects: Select[];
  if (columns.length) {
    selects = queryBuilder.getSelects(columns, TABLES.LOGS, logTable.id);
  } else {
    selects = [...SELECTS].map((select) => ({
      column: select,
    }));
  }
  const columnNames = columns.map((col) => col.field);

  // we'll search string field if query is provided

  const mainQuery = new ClickFluent();
  mainQuery
    .select(selects)
    .orderBy(orderBy.length ? orderBy : ['timestamp desc'])
    .offset((page - 1) * limit)
    .limit(limit);

  const countQuery = new ClickFluent();
  countQuery.select([{ column: 'count(*)', alias: 'count' }]);

  const addFilters = (builder) => {
    builder.from(TABLES.LOGS).where([
      {
        column: { column: commonColumns.workspaceId },
        operator: '=',
        value: workspaceId,
      },
      {
        column: { column: commonColumns.timestamp },
        operator: '>=',
        value: from,
      },
      {
        column: { column: commonColumns.timestamp },
        operator: '<=',
        value: to,
      },
    ]);

    if (filters?.length) {
      const otherFilters = filters.map((filter) => ({
        column: {
          ...queryBuilder.getField(TABLES.LOGS, filter.field, filter.type),
        },
        value: filter.value,
        operator: filter.operator,
        type: filter.type,
      }));
      builder.where(otherFilters);
    }
    if (query) {
      builder.where([
        {
          column: { column: `arrayStringConcat(string_values, ' ')` },
          operator: 'like',
          value: `%${query}%`,
        },
      ]);
    }
    return builder;
  };

  addFilters(countQuery);

  addFilters(mainQuery);

  const qs = mainQuery.build();
  const countQs = countQuery.build();

  const makeQuery = (q, params) =>
    clickhouse
      .query({
        query: q,
        format: 'JSONEachRow',
        query_params: params,
      })
      .then((r) => r.json<any>());

  const mainParams = mainQuery.getQueryParams();
  const countParams = countQuery.getQueryParams();

  console.log(ClickFluent.parse(qs, mainParams));

  const [rows, countRows] = await Promise.all([
    makeQuery(qs, mainParams),
    makeQuery(countQs, countParams),
  ]);

  console.log(countRows);
  const count = countRows[0]?.count ?? 0;
  const logRecords = formatLogs(rows, columnNames.length);
  return {
    count: +count,
    logs: renameRows(logRecords, columnNames, 'select'),
  };
};

export const getLogsForTrace = async (traceId, query) => {
  const { workspaceId } = query;
  const fluent = new ClickFluent();
  fluent
    .select(SELECTS.map((select) => ({ column: select })))
    .from(TABLES.LOGS)
    .where([
      { column: { column: 'traceId' }, operator: '=', value: traceId },
      {
        column: { column: commonColumns.workspaceId },
        operator: '=',
        value: workspaceId,
      },
    ])
    .orderBy(['timestamp desc'])
    .limit(1000);
  const q = fluent.build();
  const rows = await clickhouse
    .query({
      query: q,
      format: 'JSONEachRow',
      query_params: fluent.getQueryParams(),
    })
    .then((r) => r.json());

  return formatLogs(rows);
};
