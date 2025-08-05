import axios from 'axios';
import moment from 'moment/moment';
import { Frame } from '../types';
import { parseInterval } from '../../../utils/formatter';
import { getLegend, getMetricPeriod } from '../utils';

const PROMQL_LABEL_OPERATORS = {
  EQ: '=',
  NEQ: '!=',
  RE: '=~',
  NRE: '!~',
};

const getLabel = (labels: Record<string, any>) => {
  const keys = Object.keys(labels);
  if (!keys.length) {
    return null;
  }
  return keys.map((key) => `${key}=${labels[key]}`).join(', ');
};

const convertPromQLResponse = (data: any, query: any): Frame[] => {
  if (!data?.length) {
    return [
      {
        name: query.responseType === 'number' ? query.nodeId : query.exp,
        type: query.responseType,
        nodeId: query.nodeId,
        timestamps: [],
        values: [],
        labels: {},
      },
    ];
  }
  return data.map(({ labels, timestamps, values }) => {
    return {
      type: query.responseType,
      nodeId: query.nodeId,
      name:
        query.responseType === 'number'
          ? query.nodeId
          : getLabel(labels) || query.exp,
      timestamps,
      values,
      labels,
      legend: getLegend(query.legendFormat, labels),
    };
  });
};

export const query = async (query: any) => {
  const { exp, from, to, interval, workspaceId, promql_query_type } = query;
  const step = getMetricPeriod(
    moment(from),
    moment(to),
    parseInterval(interval),
  );

  const { data } = await axios.post(
    `${process.env.GO_LIBRARIES_ENDPOINT}/promql`,
    {
      query: exp,
      from,
      to,
      interval: step,
      workspaceId,
      queryType: promql_query_type,
    },
  );

  return convertPromQLResponse(data, query);
};

export const convertKMQueryToPromQL = (query: any) => {
  const {
    aggregation: { metric, range, stat },
  } = query;
  const filters = query.filters
    .map((filter) => {
      const { value, field, operator } = filter;
      switch (operator) {
        case PROMQL_LABEL_OPERATORS.EQ:
        case PROMQL_LABEL_OPERATORS.NEQ:
        case PROMQL_LABEL_OPERATORS.RE:
        case PROMQL_LABEL_OPERATORS.NRE: {
          return `${field}${operator}"${value}"`;
        }
        default: {
          throw new Error('Invalid oepraor');
        }
      }
    })
    .join(',');

  const func = stat.toLowerCase();
  const promQLRange = range || '1m';

  let promQLQuery = `sum(${func}(${metric}${
    filters.length ? `{${filters}}` : ''
  }[${promQLRange}]))`;

  const groupBy = query.groupBy.map((gb) => gb.field);
  if (groupBy.length) {
    const groupBys = groupBy.join(',');
    promQLQuery += ` by (${groupBys})`;
  }

  console.log('generated promql: ', promQLQuery);
  return { ...query, exp: promQLQuery };
};
