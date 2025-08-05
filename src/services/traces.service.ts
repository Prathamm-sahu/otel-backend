import {
  client as clickhouse,
  TABLES,
  getTableColumns,
  commonColumns,
} from '@km/common';
import ClickFluent from '../utils/ClickFluent';
import { formatSpan } from '../utils/span';
import queryBuilder from '../utils/queryBuilder';
import { groupBy } from 'lodash';
import countBy from 'lodash/countBy';
import { renameRows } from '../utils/formatter';

const traceTable: any = getTableColumns(TABLES.TRACES);

export const traceSelectFields = [
  traceTable.traceId,
  traceTable.timestamp,
  traceTable.serviceName,
  traceTable.traceId,
  traceTable.spanId,
  traceTable.parentSpanId,
  traceTable.startTime,
  traceTable.endTime,
  traceTable.duration,
  traceTable.eventName,
  traceTable.eventTime,
  traceTable.eventAttributes,
  traceTable.linkTraceId,
  traceTable.linkSpanId,
  traceTable.linkTraceState,
  traceTable.linkAttributes,
  `MAP_FROM_ARRAYS(${traceTable.string_keys}, ${traceTable.string_values}) as stringAttributes`,
  `MAP_FROM_ARRAYS(${traceTable.number_keys}, ${traceTable.number_values}) as numberAttributes`,
  `MAP_FROM_ARRAYS(${traceTable.bool_keys}, ${traceTable.bool_values}) as boolAttributes`,
];

export const isTraceIncomplete = (spans: any[]): boolean => {
  const spanIdsHash = countBy(spans, 'spanId');
  return spans.some(
    ({ parentSpanId }) => parentSpanId && !spanIdsHash[parentSpanId],
  );
};

const getRumSpans = async (traceIds: string[]) => {
  const rumTracesTable: Record<string, string> = getTableColumns(
    TABLES.RUM_SESSION_TRACES,
  );
  const rumTracesQuery = new ClickFluent();
  rumTracesQuery
    .select(
      [
        ...traceSelectFields,
        rumTracesTable.name,
        rumTracesTable.kind,
        rumTracesTable.statusCode,
        rumTracesTable.resource,
      ].map((select) => ({ column: select })),
    )
    .from(TABLES.RUM_SESSION_TRACES)
    .where([
      {
        column: { column: rumTracesTable.traceId },
        operator: 'IN',
        value: traceIds,
      },
    ]);

  const data = (await clickhouse
    .query({
      query: rumTracesQuery.build(),
      format: 'JSONEachRow',
      query_params: rumTracesQuery.getQueryParams(),
    })
    .then((r) => r.json())) as any[];

  return data;
};

// TODO filter by workspaceId
export const getSpansForTrace = async (traceId, query) => {
  const { workspaceId } = query;
  const builder = new ClickFluent();
  builder
    .select([...traceSelectFields].map((select) => ({ column: select })))
    .from(TABLES.TRACES)
    .where([
      { column: { column: 'traceId' }, operator: '=', value: traceId },
      {
        column: { column: commonColumns.workspaceId },
        operator: '=',
        value: workspaceId,
      },
    ]);

  const qs = builder.build();

  console.log(qs);

  const data = (await clickhouse
    .query({
      query: qs,
      format: 'JSONEachRow',
      query_params: builder.getQueryParams(),
    })
    .then((r) => r.json())) as any[];

  if (isTraceIncomplete(data)) {
    const rumSpans = await getRumSpans([traceId]);
    rumSpans.forEach((span) => data.push(span));
  }
  return data.map(formatSpan);
};

export const queryTraces = async (
  params,
  { listSpans = false }: { listSpans: boolean },
) => {
  const {
    workspaceId,
    page = 1,
    filters,
    limit,
    columns = [],
    orderBy = [],
  } = params;
  const from = ClickFluent.toDateString(params.from);
  const to = ClickFluent.toDateString(params.to);

  const addFilters = (builder) => {
    builder.from(TABLES.TRACES).where([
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
          ...queryBuilder.getField(TABLES.TRACES, filter.field, filter.type),
        },
        value: filter.value,
        operator: filter.operator,
        type: filter.type,
      }));
      builder.where(otherFilters);
    }
    return builder;
  };

  const countQuery = new ClickFluent();
  countQuery.select([
    {
      column: `COUNT(${listSpans ? '*' : 'DISTINCT traceId'})`,
      alias: 'COUNT',
    },
  ]);
  addFilters(countQuery);

  let innerQuery, innerQueryParams;

  // inner query limits the number of traces returned, not required when returning spans
  if (!listSpans) {
    innerQuery = new ClickFluent();
    innerQuery.select([{ column: `DISTINCT ${traceTable.traceId}` }]);

    addFilters(innerQuery);

    innerQuery
      .orderBy(orderBy.length ? orderBy : ['timestamp desc'])
      .offset((page - 1) * 20)
      .limit(20);
    innerQueryParams = innerQuery.getQueryParams();

    console.log('inner');
    console.log(ClickFluent.parse(innerQuery.build(), innerQueryParams));
  }

  const tracesQuery = new ClickFluent();

  if (innerQueryParams) {
    tracesQuery.addQueryParams(innerQueryParams);
  }

  let selects;
  if (columns.length) {
    selects = queryBuilder.getSelects(
      columns,
      TABLES.TRACES,
      traceTable.spanId,
    );
  } else {
    selects = [...traceSelectFields.map((select) => ({ column: select }))];
  }

  tracesQuery
    .select(selects)
    .from(TABLES.TRACES)
    .orderBy(orderBy.length ? orderBy : ['timestamp desc']);

  if (innerQuery) {
    tracesQuery.where([
      {
        column: { column: 'traceId' },
        operator: 'IN',
        value: innerQuery,
      },
    ]);
  }

  if (listSpans) {
    addFilters(tracesQuery);
    tracesQuery.limit(limit).offset((page - 1) * limit);
  }

  const makeQuery = (q, params) =>
    clickhouse
      .query({
        query: q,
        format: 'JSONEachRow',
        query_params: params,
      })
      .then((r) => r.json<any>()); // TODO type

  const [tracesRows, countRows] = await Promise.all([
    makeQuery(tracesQuery.build(), tracesQuery.getQueryParams()),
    makeQuery(countQuery.build(), countQuery.getQueryParams()),
  ]);

  if (listSpans) {
    const selectKeys = params.columns.map((i) => i.field);
    return {
      spans: renameRows(tracesRows, selectKeys, 'select'),
      count: countRows[0].COUNT,
    };
  }

  const groupedtrace = groupBy(tracesRows as any, 'traceId');

  const incompleteTraceIds = [];
  for (const traceId of Object.keys(groupedtrace)) {
    if (isTraceIncomplete(groupedtrace[traceId])) {
      incompleteTraceIds.push(traceId);
    }
  }

  if (incompleteTraceIds.length) {
    const rumSpans = await getRumSpans(incompleteTraceIds);
    rumSpans.forEach((span) => groupedtrace[span.traceId].push(span));
  }

  const traces = [];
  let count = countRows[0]?.COUNT ?? 0;
  for (let traceId of Object.keys(groupedtrace)) {
    const spans = groupedtrace[traceId].map(formatSpan);
    traces.push({
      traceId,
      spans,
    });
  }
  return {
    traces,
    count: +count,
  };
};
