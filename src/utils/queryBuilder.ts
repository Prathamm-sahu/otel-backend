import { TABLES, hasColumn, commonColumns, getTableColumns } from '@km/common';
import {
  keyFieldMap,
  valueFieldMap,
  aggregateFunctions,
  dataTypes,
  TIMESERIES_DATA_POINTS_LIMIT,
  INSTRUMENT,
  AGGREGATION,
} from '../constants';
import ClickFluent, { Select } from './ClickFluent';
import { getMetricsQuery } from './metrics';
import countBy from 'lodash/countBy';
import { getRumPagesView } from '../services/rum.service';

function getField(table, fieldName, fieldType = dataTypes.ROOT) {
  if (fieldType === dataTypes.ROOT || fieldType === '') {
    const isColumn: any = hasColumn(table, fieldName);
    if (isColumn)
      return { column: fieldName, type: dataTypes.STRING, fieldType };
  }
  const keyField = keyFieldMap[fieldType];
  const valueField = valueFieldMap[fieldType];
  return {
    column: `${valueField}[indexOf(${keyField}, _field)]`,
    field: fieldName,
    type: dataTypes.STRING,
    keyField,
    valueField,
    fieldType,
  };
}

function getAggFieldAlias(aggParam) {
  return aggParam.stat;
}

function getSelects(columns, table, uniqueCol) {
  return columns
    .map((col, idx) => ({
      ...getField(table, col.field, col.type),
      alias: `select_${idx}`,
    }))
    .concat([
      {
        field: uniqueCol,
        type: 'root',
        alias: 'id',
      },
    ]);
}

function addFilters(qb: ClickFluent, params, useAllTimeFilters = true) {
  const { from, to, filters, aggregation, aggregations } = params;
  const fromDateString = from && ClickFluent.toDateString(+from);
  const toDateString = to && ClickFluent.toDateString(+to);

  const { workspaceId, timestamp } = commonColumns;
  const baseFilters = useAllTimeFilters
    ? [
        {
          column: { column: timestamp },
          operator: '>=',
          value: fromDateString,
        },
        { column: { column: timestamp }, operator: '<=', value: toDateString },
      ]
    : [
        {
          column: { column: timestamp },
          operator: '>=',
          value: fromDateString,
        },
      ];

  if (params.workspaceId) {
    baseFilters.push({
      column: { column: workspaceId },
      operator: '=',
      value: params.workspaceId,
    });
  }

  if (params.rumSessionId) {
    const rumTable = getTableColumns(TABLES.RUM_SESSION_TRACES) as any;
    baseFilters.push({
      column: { column: rumTable.rumSessionId },
      operator: '=',
      value: params.rumSessionId,
    });
  }

  const filteredBaseFilters = baseFilters.filter(
    (filter) => filter.value !== undefined,
  );
  filteredBaseFilters.length && qb.where(filteredBaseFilters);

  if (filters?.length) {
    const otherFilters = filters
    .filter((filter) => filter.value !== "")
    .map((filter) => ({
      column: { ...getField(qb.table, filter.field, filter.type) },
      value: filter.value,
      operator: filter.operator,
      type: filter.type,
    }));
    qb.where(otherFilters);
  }

  const metric = aggregation?.metric || aggregations?.[0].metric;
  if (metric) {
    qb.where([
      {
        column: { column: (getTableColumns(TABLES.METRICS) as any).metric },
        operator: '=',
        value: metric,
      },
    ]);
  }
}

// generate sql statement for the aggregation part of the query
function buildAggregationString(table, aggregations: any[]) {
  let selectFields: Select[] = [];

  const statCount = countBy(aggregations, 'stat');
  for (const aggregation of aggregations) {
    const { type, field, stat } = aggregation;

    // only "count" aggregation works on non numeric fields
    // if (type !== 'number' && stat !== 'COUNT') {
    //   throw new Error(`aggregation ${stat} cannot be applied on  ${type}`);
    // }

    const {
      column,
      field: fieldString,
      type: fieldType,
    } = getField(table, field, type);
    const alias =
      statCount[stat] > 1 ? `${stat}_${column}` : getAggFieldAlias(aggregation);

    // quantile aggregation function needs to be generated on the fly,
    // and they starts with p as 'p50', 'p90', 'p95', 'p99' etc
    if (stat === aggregateFunctions.COUNT) {
      selectFields.push({ column: `count(*)`, alias: 'count' });
    } else if (stat.startsWith('P')) {
      const quantile = parseInt(stat.slice(1)) / 100;
      selectFields.push({
        column: `quantile(${quantile})(${column})`,
        field: fieldString,
        type: fieldType,
        alias,
      });
    } else if (stat === aggregateFunctions.COUNT_DISTINCT) {
      selectFields.push({
        column: `COUNT(DISTINCT ${column})`,
        field: fieldString,
        type: fieldType,
        alias,
      });
    } else if (stat === aggregateFunctions.LAST) {
      selectFields.push({
        column: `argMax(${column}, ${commonColumns.timestamp})`,
        field: fieldString,
        type: fieldType,
        alias,
      });
    } else if (stat === aggregateFunctions.FIRST) {
      selectFields.push({
        column: `argMin(${column}, ${commonColumns.timestamp})`,
        field: fieldString,
        type: fieldType,
        alias,
      });
    } else {
      selectFields.push({
        column: `${aggregateFunctions[stat]}(${column})`,
        field: fieldString,
        type: fieldType,
        alias,
      });
    }
  }

  return selectFields;
}

function buildInnerFilterForTimeSeriesQuery(table, params) {
  const qb = new ClickFluent();
  const aggFields = buildAggregationString(table, params.aggregation);
  qb.select([]).from(table);
  addFilters(table, params);
}

// TODO handle order by
function getFillQuery(params) {
  return '';
  const { from, to, interval } = params;
  const fromDateString = ClickFluent.toDateString(+from);
  const toDateString = ClickFluent.toDateString(+to);
  return `
    WITH FILL
    TO toDateTime('${fromDateString}')
    STEP toIntervalSecond(-${interval})
  `;
}

// builds the time series  query
function buildSeriesQuery(table, params) {
  const qb = new ClickFluent();

  let fromQuery, fromQueryParams;
  const aggregations = params.aggregations || [params.aggregation];
  const isMetricDs = table === TABLES.METRICS;
  if (isMetricDs) {
    ({ query: fromQuery, params: fromQueryParams } = getMetricsQuery(
      params,
      aggregations,
    ));
  }
  const isRumPagesDs = table === TABLES.RUM_PAGES;
  if (isRumPagesDs) {
    ({ query: fromQuery, params: fromQueryParams } = getRumPagesView(params));
  }

  let selectFields =
    table !== TABLES.METRICS
      ? buildAggregationString(table, aggregations)
      : buildMetricsAggregationString(aggregations);

  if (params.groupBy?.length) {
    params.groupBy.forEach(({ field, type }, idx) => {
      const agg = params.aggregation || {};
      const isInAgg =
        agg.field === field &&
        type === agg.type &&
        table !== TABLES.METRICS &&
        agg.stat !== aggregateFunctions.COUNT;
      if (!isInAgg) {
        const select = {
          ...getField(table, field, type),
          alias: `group_${idx}`,
        };

        selectFields.push(select);
        qb.groupBy([select.alias]);
      }
    });
  }

  qb.select([
    ...selectFields,
    {
      column: `toStartOfInterval(timestamp, INTERVAL _field SECOND)`,
      field: params.interval,
      alias: 'time',
      type: dataTypes.NUMBER,
    },
  ]);

  qb.from(fromQuery || table);
  if (!isMetricDs && !isRumPagesDs) {
    addFilters(qb, params);
  }

  qb.groupBy(['time']);
  qb.orderBy(['time ASC']);
  qb.limit(TIMESERIES_DATA_POINTS_LIMIT);

  /*
    TODO: add order by
    For ordering time series data, we'll have to first get ordered values of the aggregation
    then apply limit. Use this data as inner query of the main time series query
    Since we're already doing the aggregate query, I think it'll be better to use the result of that
    query as filter for the time series query
   */
  // if (params.orderBy?.field) {
  //   const { field, order } = params.orderBy;
  //   const agg = params.aggregations.find((agg) => agg.field === field);
  //   if (agg) {
  //     const alias = getAggFieldAlias(agg);
  //   }
  //   if (orders.length) {
  //     aggregationQuery += ` order by ${orders.join(',')}`;
  //   }
  // }

  // if group by is specified, aggregation needs to be done over the period but
  // rows are also grouped by the group by field

  return {
    query: qb.build(),
    params: { ...qb.getQueryParams(), ...fromQueryParams },
  };
}

function buildAggregationQuery(table, params) {
  const qb = new ClickFluent();
  let fromQuery, fromQueryParams;
  const aggregations = params.aggregations || [params.aggregation];
  const isMetricDs = table === TABLES.METRICS;
  if (isMetricDs) {
    ({ query: fromQuery, params: fromQueryParams } = getMetricsQuery(
      params,
      aggregations,
    ));
  }
  const isRumPagesDs = table === TABLES.RUM_PAGES;
  if (isRumPagesDs) {
    ({ query: fromQuery, params: fromQueryParams } = getRumPagesView(params));
  }

  let selectFields =
    table !== TABLES.METRICS
      ? buildAggregationString(table, aggregations)
      : buildMetricsAggregationString(aggregations);

  if (params.groupBy?.length) {
    params.groupBy.forEach(({ field, type }, idx) => {
      const agg = params.aggregation || {};
      const isInAgg =
        agg.field === field &&
        type === agg.type &&
        table !== TABLES.METRICS &&
        agg.stat !== aggregateFunctions.COUNT;
      if (!isInAgg) {
        const select = {
          ...getField(table, field, type),
          alias: `group_${idx}`,
        };

        selectFields.push(select);
        qb.groupBy([select.alias]);
      }
    });
  }

  qb.select(selectFields);

  qb.from(fromQuery || table);

  if (!isMetricDs && !isRumPagesDs) {
    addFilters(qb, params);
  }

  (params.orderBy || []).forEach(({ field, type, order }) => {
    const select = selectFields.find((select) => {
      if (select.field) {
        return select.field === field && select.fieldType === type;
      }
      return select.column === field || select.alias === field;
    });
    select && qb.orderBy([`${select.alias} ${order}`]);
  });

  qb.limit(params.limit);

  // if group by is specified, aggregation is segregated by the group field

  // if (params.orderBy?.field) {
  //   const orders = [];
  //   const { field, order } = params.orderBy;
  //   const agg = params.aggregations.find((agg) => agg.field === field);
  //   if (agg) {
  //     const alias = getAggFieldAlias(agg);
  //     orders.push(`${alias} ${order}`);
  //   }

  //   if (orders.length) {
  //     aggregationQuery += ` order by ${orders.join(',')}`;
  //   }
  // }

  // if (params.limit) {
  //   aggregationQuery += ` limit ${params.limit}`;
  // }

  return {
    query: qb.build(),
    params: { ...qb.getQueryParams(), ...fromQueryParams },
  };
}

function buildMetricsAggregationString(aggregations: any[]) {
  let selectFields: Select[] = [];
  const metricTable: any = getTableColumns(TABLES.METRICS);

  const { temporality, metricType } = aggregations[0];
  for (const aggregation of aggregations) {
    const { stat } = aggregation;

    let fieldString = metricTable.value;
    if (
      temporality !== AGGREGATION.CUMULATIVE &&
      [INSTRUMENT.HISTOGRAM, INSTRUMENT.EXP_HISTOGRAM].includes(metricType)
    ) {
      fieldString = `arrayJoin(${metricTable.histogram})`;
    }
    const alias = getAggFieldAlias(aggregation);

    if (stat.startsWith('P')) {
      // caculate multiple histogram  quantiles in single query
      const quantiles = stat
        .split(',')
        .map((qnt) => parseInt(qnt.slice(1)) / 100)
        .filter((qnt) => !Number.isNaN(qnt));

      quantiles.forEach((quantile) => {
        selectFields.push({
          column: `quantile(${quantile})(${fieldString})`,
          alias: `P${quantile * 100}`,
        });
      });
    } else if (stat === aggregateFunctions.COUNT_DISTINCT) {
      selectFields.push({ column: `COUNT(DISTINCT ${fieldString})`, alias });
    } else if (stat === aggregateFunctions.LAST) {
      selectFields.push({
        column: `argMax(${fieldString}, ${commonColumns.timestamp})`,
        alias,
      });
    } else if (stat === aggregateFunctions.FIRST) {
      selectFields.push({
        column: `argMin(${fieldString}, ${commonColumns.timestamp})`,
        alias,
      });
    } else {
      selectFields.push({
        column: `${aggregateFunctions[stat]}(${fieldString})`,
        alias,
      });
    }
  }
  return selectFields;
}

export default {
  addFilters,
  buildAggregationQuery,
  buildSeriesQuery,
  getField,
  getSelects,
};
