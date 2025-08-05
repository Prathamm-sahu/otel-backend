import moment from 'moment';
import { graphQLClient, gql } from '@km/common';
import { buildDataFrames, getMetricPeriod } from '../utils';
import { CWQuery } from '../types';

function escapeDoubleQuotes(values: string[]) {
  return values.map((i) => i.replaceAll('"', `\\"`));
}

function join(
  arr: string[],
  delimiter: string,
  prefix: string,
  suffix: string,
) {
  let result = '';
  const size = arr.length;
  arr.forEach((val, idx) => {
    result += prefix + val + suffix;
    if (idx !== size - 1) {
      result += delimiter;
    }
  });
  return result;
}

function appendQuery(current: string, value: string) {
  if (value) {
    if (current) {
      return `${current} ${value}`;
    }
    return value;
  }
  return current;
}

function buildDimensionQuery(name: string, values: string[]) {
  if (values.length > 1) {
    const str = join(values, ' OR ', `"${name}"="`, '"');
    return `(${str})`;
  }
  return `"${name}"="${values[0]}"`;
}

export const buildSearchExpression = (query: CWQuery) => {
  const dimensionNames: string[] = [];
  const unknownDimensions = [];
  const knownDimensions: Record<string, string[]> = {};
  Object.keys(query.dimensions)
    .sort()
    .forEach((key) => {
      dimensionNames.push(`"${key}"`);
      const value = escapeDoubleQuotes(query.dimensions[key]);
      const hasWildcard = value.some((i) => i === '*');
      if (hasWildcard) {
        unknownDimensions.push(key);
      } else {
        knownDimensions[key] = value;
      }
    });
  let searchTerm = `MetricName="${query.metric}"`;
  Object.keys(knownDimensions)
    .sort()
    .forEach((key) => {
      const value = knownDimensions[key];
      const valueExpression = buildDimensionQuery(key, value);
      searchTerm = appendQuery(searchTerm, valueExpression);
    });

  let schema = `"${query.namespace}"`;
  if (dimensionNames.length) {
    schema += `,${join(dimensionNames, ',', '', '')}`;
  }

  let { interval } = query;
  return `REMOVE_EMPTY(SEARCH('{${schema}} ${searchTerm}', '${query.stat}', ${interval}))`;
};

export const queryData = async (options: CWQuery) => {
  const { nodeId, region, time_range, datasourceId, dimensions } = options;

  const { account }: any = await graphQLClient.request(
    gql`
      query getAccountStatus($accountId: String!) {
        account: accounts_by_pk(id: $accountId) {
          id
          delegation_status
          delegation_status_reason
        }
      }
    `,
    {
      accountId: datasourceId,
    },
  );

  if (!account) {
    throw new Error('Invalid AWS datasource');
  }

  if (account.delegation_status === 'permission_error') {
    throw new Error(account.delegation_status_reason);
  }

  /**
   * For better performance, specify StartTime and EndTime values that align with
   * the value of the metric's Period and sync up with the beginning and end of an hour.
   * For example, if the Period of a metric is 5 minutes, specifying 12:05 or 12:30 as StartTime
   * can get a faster response from CloudWatch than setting 12:07 or 12:29 as the StartTime.
   */
  const period = options.interval;
  let { from, to } = options.time_range;
  // Align start time (from) to the nearest boundary based on the period
  from = Math.floor(from / period) * period;
  // Align end time (to) to the nearest boundary based on the period
  to = Math.ceil(to / period) * period;

  const { metric_data }: any = await graphQLClient.request(
    gql`
      query cwMetricData(
        $startTime: Date!
        $accountId: String!
        $region: String!
        $endTime: Date!
        $metricsQueries: [CWMetricQueryInput!]!
      ) {
        metric_data(
          startTime: $startTime
          accountId: $accountId
          region: $region
          endTime: $endTime
          metricsQueries: $metricsQueries
        ) {
          id
          label
          timestamps
          values
        }
      }
    `,
    {
      startTime: new Date(from).toJSON(),
      accountId: datasourceId,
      region: region,
      endTime: new Date(to).toJSON(),
      metricsQueries: [
        {
          Expression: buildSearchExpression(options),
          Id: `query_${nodeId}`,
          Label: Object.keys(dimensions)
            .map((dimensionKey) => "${PROP('Dim." + dimensionKey + "')}")
            .join(' '),
          ReturnData: true,
        },
      ],
    },
  );
  return buildDataFrames(options, metric_data);
};
