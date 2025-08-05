import moment from 'moment/moment';
import { TABLES, client as clickhouse } from '@km/common';
import queryBuilder from '../utils/queryBuilder';
import {
  formatSeriesData,
  formatAggregateData,
  parseInterval,
} from '../utils/formatter';
import {  getMetricPeriod } from '../services/alarms/utils';
import ClickFluent from "../utils/ClickFluent";

type AggregateBucket = {
  labels: Record<string, string>;
  aggregates: Record<string, number>;
};

export type AggregateResp = {
  series?: { timestamp: number; buckets: AggregateBucket[] }[];
  aggregates?: AggregateBucket[];
};

export const runAggregation = async (
  table,
  params,
  runSingleAggregate = true,
): Promise<AggregateResp> => {
  const promises = new Array(2);
  const query = (query, query_params) =>
    clickhouse.query({
      query,
      format: 'JSONEachRow',
      query_params,
    });

  if (params.interval) {
    const { from, to } = params;
    params.interval = getMetricPeriod(moment(from), moment(to), parseInterval(params.interval));
  }

  if (runSingleAggregate) {
    const { query: aggregateQuery, params: queryParams } =
      queryBuilder.buildAggregationQuery(table, params);
    console.log('aggregateQuery');
    console.log(ClickFluent.parse(aggregateQuery, queryParams));
    promises[0] = query(aggregateQuery, queryParams);
  }

  if (params.interval) {
    const { query: seriesQuery, params: queryParams } =
      queryBuilder.buildSeriesQuery(table, params);
    console.log('seriesQuery');
    console.log(ClickFluent.parse(seriesQuery, queryParams));
    promises[1] = query(seriesQuery, queryParams);
  }

  const [aggregateResp, seriesResp] = await Promise.all(promises);

  const response: any = {};

  if (seriesResp) {
    const seriesData = await seriesResp.json();
    response.series = formatSeriesData(seriesData, params.groupBy);
  }
  if (aggregateResp) {
    const aggregateData = await aggregateResp.json();
    response.aggregates = formatAggregateData(aggregateData, params.groupBy);
  }
  return response;
};
