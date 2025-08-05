import { TABLES, client as clickhouse, getTableColumns } from '@km/common';
import ClickFluent, { Where } from '../utils/ClickFluent';
import { componentType, userInteractions } from '../utils/rum';
import { formatSpan } from '../utils/span';
import { traceSelectFields } from './traces.service';

export const getRecordingEvents = async (params) => {
  const {
    workspaceId,
    rumSessionId,
    limit = 500,
    from: fromTimestamp,
    withAggregate,
  } = params;
  const recorderTable: any = getTableColumns(TABLES.RUM_SESSION_RECORDER);

  const where = [
    {
      column: { column: recorderTable.workspaceId },
      operator: '=',
      value: workspaceId,
    },
    {
      column: { column: recorderTable.rumSessionId },
      operator: '=',
      value: rumSessionId,
    },
  ];

  const eventsQuery = new ClickFluent();
  eventsQuery
    .from(TABLES.RUM_SESSION_RECORDER)
    .select([{ column: recorderTable.body }])
    .where(where)
    .orderBy(['timestamp']);

  if (fromTimestamp) {
    eventsQuery.where([
      {
        column: {
          column: `toUnixTimestamp64Milli(${recorderTable.timestamp})`,
        },
        operator: '>',
        value: fromTimestamp,
      },
    ]);
  }
  eventsQuery.offset(0).limit(limit);

  const aggQueryBuilder = withAggregate && new ClickFluent();
  withAggregate &&
    aggQueryBuilder
      .from(TABLES.RUM_SESSION_RECORDER)
      .select([
        {
          column: 'count(*)',
          alias: 'total',
        },
        {
          column: `toUnixTimestamp64Milli(max(${recorderTable.timestamp}))`,
          alias: 'end',
        },
        {
          column: `toUnixTimestamp64Milli(min(${recorderTable.timestamp}))`,
          alias: 'start',
        },
      ])
      .where(where)
      .groupBy([recorderTable.rumSessionId]);

  const query = eventsQuery.build();
  const query_params = eventsQuery.getQueryParams();
  console.log('recordingEventsQuery:', ClickFluent.parse(query, query_params));

  let aggQuery, aggQueryParams;
  if (withAggregate) {
    aggQuery = aggQueryBuilder.build();
    aggQueryParams = aggQueryBuilder.getQueryParams();
    console.log(
      'recordingEventsQuery-agg:',
      ClickFluent.parse(aggQuery, aggQueryParams),
    );
  }

  const [eventsResp, aggEventsResp] = await Promise.all(
    [
      clickhouse.query({
        query,
        format: 'JSONEachRow',
        query_params,
      }),
      withAggregate &&
        clickhouse.query({
          query: aggQuery,
          format: 'JSONEachRow',
          query_params: aggQueryParams,
        }),
    ].filter(Boolean),
  );

  const eventsResult = (await eventsResp.json()) as any;

  if (withAggregate) {
    const aggEvents = (await aggEventsResp.json()) as any;
    return {
      events: eventsResult,
      total: +aggEvents[0]?.total,
      start: +aggEvents[0]?.start,
      end: +aggEvents[0]?.end,
    };
  } else {
    return {
      events: eventsResult,
    };
  }
};

const addFilters = (
  qb: ClickFluent,
  workspaceId,
  from,
  to,
  rumSessionId,
  filters?,
  table?,
) => {
  const rumTracesTable: any = getTableColumns(TABLES.RUM_SESSION_TRACES);
  qb.where(
    [
      {
        column: {
          column: rumTracesTable.workspaceId,
        },
        operator: '=',
        value: workspaceId,
      },
      rumSessionId && {
        column: { column: rumTracesTable.rumSessionId },
        operator: '=',
        value: rumSessionId,
      },
      from && {
        column: {
          column: `toUnixTimestamp64Milli(${rumTracesTable.timestamp})`,
        },
        operator: '>=',
        value: from,
      },
      to && {
        column: {
          column: `toUnixTimestamp64Milli(${rumTracesTable.timestamp})`,
        },
        operator: '<=',
        value: to,
      },
    ]
      .filter(Boolean)
      .concat(
        (filters || [])
          .filter(({ field }) => Object.values(table).includes(field))
          .map((filter) => ({
            column: {
              column: filter.field,
            },
            operator: filter.operator,
            value: filter.value,
          })),
      ),
  );
};

const getPagesQueryCondtions = (rumTracesTable) => {
  return [
    {
      column: { column: rumTracesTable.component },
      operator: 'IN',
      value: Object.values(componentType),
    },
    {
      column: { column: rumTracesTable.eventType },
      operator: 'IN',
      value: Object.values(userInteractions).concat(['']),
    },
  ];
};

export const getSessions = async ({
  workspaceId,
  from,
  to,
  page,
  limit,
  filters,
}) => {
  const recorderTable: any = getTableColumns(TABLES.RUM_SESSION_RECORDER);
  const rumTracesTable: any = getTableColumns(TABLES.RUM_SESSION_TRACES);

  const durationAgg = new ClickFluent();
  durationAgg
    .from(TABLES.RUM_SESSION_RECORDER)
    .select([
      {
        column: rumTracesTable.rumSessionId,
      },
      {
        column: `toUnixTimestamp64Milli(max(${recorderTable.timestamp}))`,
        alias: 'recordingEnd',
      },
      {
        column: `toUnixTimestamp64Milli(min(${recorderTable.timestamp}))`,
        alias: 'recordingStart',
      },
    ])
    .groupBy([recorderTable.rumSessionId]);
  addFilters(durationAgg, workspaceId, null, null, null, null, recorderTable);

  const durationQuery = durationAgg.build();
  const durationQueryParams = durationAgg.getQueryParams();
  console.log(
    'duration-query:',
    ClickFluent.parse(durationQuery, durationQueryParams),
  );

  const rumTraces = new ClickFluent();
  rumTraces
    .from(
      `${TABLES.RUM_SESSION_TRACES} LEFT JOIN (${durationQuery}) as recorder USING ${rumTracesTable.rumSessionId}`,
    )
    .select(
      [
        {
          column: rumTracesTable.rumSessionId,
        },
        {
          column: `countIf(${rumTracesTable.eventType} != '' and ${rumTracesTable.parentSpanId} == '')`,
          alias: 'actions',
        },
        {
          column: `countIf(${rumTracesTable.component} == '${componentType.ERROR}')`,
          alias: 'errors',
        },
        {
          column: `toUnixTimestamp64Milli(max(${rumTracesTable.timestamp}))`,
          alias: 'end',
        },
        {
          column: `toUnixTimestamp64Milli(min(${rumTracesTable.timestamp}))`,
          alias: 'start',
        },
        {
          column: `any(recordingEnd - recordingStart)`,
          alias: 'duration',
        },
      ].concat(
        [
          rumTracesTable.country,
          rumTracesTable.city,
          rumTracesTable.os,
          rumTracesTable.osVersion,
          rumTracesTable.browser,
          rumTracesTable.browserVersion,
          rumTracesTable.device,
          rumTracesTable.deviceType,
          rumTracesTable.origin,
          rumTracesTable.userId,
          rumTracesTable.userEmail,
        ].map((col) => ({
          column: `anyIf(${col}, notEmpty(${col}))`,
          alias: `agg_${col}`,
        })),
      ),
    )
    .where(getPagesQueryCondtions(rumTracesTable))
    .groupBy([rumTracesTable.rumSessionId])
    .orderBy([`start desc`])
    .offset((page - 1) * limit)
    .limit(limit);
  addFilters(rumTraces, workspaceId, from, to, null, filters, rumTracesTable);

  const query = rumTraces.build();
  const queryParams = { ...durationQueryParams, ...rumTraces.getQueryParams() };
  const rumTracesAgg = new ClickFluent();
  rumTracesAgg.from(TABLES.RUM_SESSION_TRACES).select([
    {
      column: `count(distinct ${rumTracesTable.rumSessionId})`,
      alias: 'total',
    },
  ]);
  addFilters(
    rumTracesAgg,
    workspaceId,
    from,
    to,
    null,
    filters,
    rumTracesTable,
  );

  const aggQuery = rumTracesAgg.build();
  const aggQueryParams = rumTracesAgg.getQueryParams();
  console.log(
    'sessions-agg query:',
    ClickFluent.parse(aggQuery, aggQueryParams),
  );

  const [sessions, aggResp] = await Promise.all([
    clickhouse.query({
      query,
      format: 'JSONEachRow',
      query_params: queryParams,
    }),
    clickhouse.query({
      query: aggQuery,
      format: 'JSONEachRow',
      query_params: aggQueryParams,
    }),
  ]);

  const sessionResult = (await sessions.json()) as any;
  const aggResult = (await aggResp.json()) as any;

  return {
    sessions: sessionResult,
    total: +aggResult[0]?.total,
  };
};

export const getSpans = async ({
  from,
  to,
  workspaceId,
  rumSessionId,
  filters,
}) => {
  const rumTracesTable: Record<string, string> = getTableColumns(
    TABLES.RUM_SESSION_TRACES,
  );

  const builder = new ClickFluent();
  builder
    .select(
      [
        ...traceSelectFields,
        rumTracesTable.name,
        rumTracesTable.kind,
        rumTracesTable.statusCode,
        rumTracesTable.resource,
        rumTracesTable.groupId,
        rumTracesTable.component,
      ]
        .map((select) => ({
          column: select,
        }))
        .concat([{ column: 1, alias: 'isRumSpan' }] as any),
    )
    .from(TABLES.RUM_SESSION_TRACES)
    .orderBy([`${rumTracesTable.startTime}`]);

  addFilters(
    builder,
    workspaceId,
    from,
    to,
    rumSessionId,
    filters,
    rumTracesTable,
  );
  const query = builder.build();
  const queryParams = builder.getQueryParams();
  console.log('sessions-trace query', ClickFluent.parse(query, queryParams));

  const rumSpans = (await clickhouse
    .query({
      query,
      format: 'JSONEachRow',
      query_params: queryParams,
    })
    .then((r) => r.json())) as any[];

  const fetchAndXhrTraceIds = [];
  for (const rumSpan of rumSpans) {
    const { component, traceId } = rumSpan;
    if (component === componentType.FETCH || component === componentType.XHR) {
      fetchAndXhrTraceIds.push(traceId);
    }
  }

  // check to see if fetch and xhr request spans have children spans in the trace table and add them
  let spans = rumSpans;
  if (fetchAndXhrTraceIds.length) {
    const tracesTable: Record<string, string> = getTableColumns(TABLES.TRACES);
    const tracesQuery = new ClickFluent();
    tracesQuery
      .select(traceSelectFields.map((select) => ({ column: select })))
      .from(TABLES.TRACES)
      .where([
        {
          column: { column: tracesTable.traceId },
          operator: 'IN',
          value: fetchAndXhrTraceIds,
        },
      ]);

    const regularSpans = (await clickhouse
      .query({
        query: tracesQuery.build(),
        format: 'JSONEachRow',
        query_params: tracesQuery.getQueryParams(),
      })
      .then((r) => r.json())) as any[];

    spans = spans.concat(regularSpans);
  }

  return spans.map(formatSpan);
};

export const getPages = async ({
  from,
  to,
  workspaceId,
  rumSessionId,
  page,
  limit,
  filters,
}) => {
  const rumTracesTable: any = getTableColumns(TABLES.RUM_SESSION_TRACES);

  let select = [
    rumTracesTable.spanId,
    rumTracesTable.parentSpanId,
    rumTracesTable.rumSessionId,
    rumTracesTable.groupId,
    rumTracesTable.origin,
    rumTracesTable.route,
    rumTracesTable.timestamp,
    rumTracesTable.component,
    rumTracesTable.eventType,
    rumTracesTable.targetXPath,
  ].map((col) => ({ column: col }));

  const rumTraces = new ClickFluent();
  rumTraces
    .from(TABLES.RUM_SESSION_TRACES)
    .select(select)
    .where(getPagesQueryCondtions(rumTracesTable))
    .orderBy([`${rumTracesTable.timestamp} asc`])
    .offset((page - 1) * limit)
    .limit(limit);
  addFilters(
    rumTraces,
    workspaceId,
    from,
    to,
    rumSessionId,
    filters,
    rumTracesTable,
  );

  const query = rumTraces.build();
  const queryParams = rumTraces.getQueryParams();

  console.log('rum pages query:', ClickFluent.parse(query, queryParams));

  const rumTracesResp = await clickhouse.query({
    query,
    format: 'JSONEachRow',
    query_params: queryParams,
  });

  const rows = (await rumTracesResp.json()) as any[];

  return groupSpansIntoPages(rows);
};

export const groupSpansIntoPages = (rows) => {
  const groups = {};
  rows.forEach((row) => {
    const {
      rumSessionId,
      spanId,
      origin,
      route,
      groupId,
      eventType,
      targetXPath,
      timestamp,
      parentSpanId,
    } = row;

    if (!groups[rumSessionId]) {
      groups[rumSessionId] = {
        pages: [],
        prevRoute: undefined,
      };
    }

    const session = groups[rumSessionId];
    const { prevRoute } = session;

    let totalPages;
    if (!prevRoute || prevRoute !== route) {
      totalPages = session.pages.push({
        rumSessionId,
        origin,
        route,
        timestamp,
        events: [],
      });
    } else {
      totalPages = session.pages.length;
    }

    const currentPageIdx = totalPages - 1;

    if (row.component === componentType.ERROR) {
      session.pages[currentPageIdx].events.push({
        groupId,
        timestamp,
        spanId,
        error: true,
      });
    } else if (
      row.component === componentType.USER_INTERACTION &&
      eventType &&
      parentSpanId === ''
    ) {
      session.pages[currentPageIdx].events.push({
        spanId,
        eventType,
        targetXPath,
        timestamp,
      });
    }

    session.prevRoute = route;
  });

  return Object.values(groups).flatMap((e: any) => e.pages);
};

export const getRumPagesView = ({ workspaceId, from, to, filters }) => {
  const rumTracesTable: any = getTableColumns(TABLES.RUM_SESSION_TRACES);

  const rumPagesSubQuery = new ClickFluent();
  rumPagesSubQuery
    .from(TABLES.RUM_SESSION_TRACES)
    .select([
      {
        column: '*',
      },
      {
        column: `leadInFrame(${rumTracesTable.route}) OVER (PARTITION BY ${rumTracesTable.rumSessionId} ORDER BY ${rumTracesTable.timestamp} ASC ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING)`, // returns the next row's route
        alias: 'nextRoute',
      },
    ])
    .where(getPagesQueryCondtions(rumTracesTable));
  addFilters(
    rumPagesSubQuery,
    workspaceId,
    from,
    to,
    null,
    null,
    rumTracesTable,
  );

  const query = rumPagesSubQuery.build();
  const params = rumPagesSubQuery.getQueryParams();

  const rumPages = new ClickFluent();
  rumPages
    .from(`(${query})`)
    .select([
      {
        column: '*',
      },
    ])
    .where([
      {
        column: { column: rumTracesTable.route },
        operator: '!=',
        type: 'root',
        value: { column: 'nextRoute' },
      },
    ]);
  addFilters(rumPages, workspaceId, null, null, null, filters, rumTracesTable);

  return {
    query: `(${rumPages.build()})`,
    params: { ...rumPages.getQueryParams(), ...params },
  };
};
