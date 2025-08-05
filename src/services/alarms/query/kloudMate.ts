import { buildKMDataFrames } from '../utils/index';
import { KMQuery } from '../types';
import { runAggregation } from '../../aggregation.service';
import { convertKMQueryToPromQL, query as promQLQuery } from './promql';
import { QUERY_TYPE } from './constants';
import { aggregateFunctions } from '../../../constants';

const funcsToQueryPromQL = [aggregateFunctions.RATE];

export const queryData = async (options: KMQuery) => {
  const query = {
    ...options,
    workspaceId: options.workspaceId,
    ...options.time_range,
  };

  if (query.query_type === QUERY_TYPE.PROMQL) {
    return await promQLQuery(query);
  }

  if (funcsToQueryPromQL.includes(query.aggregation.stat)) {
    const convertedQuery = convertKMQueryToPromQL(query);
    return await promQLQuery(convertedQuery);
  }

  const result = await runAggregation(
    query.dataset,
    query,
    query.responseType === 'number',
  );
  return buildKMDataFrames(options, result);
};
