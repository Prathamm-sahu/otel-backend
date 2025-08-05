/* eslint-disable */
import * as moment from 'moment';
import { queryData } from './kloudMate';
import { QuerySourcesType, StageTypes } from '../types';

const defaultOptions = {
  metric: 'duration',
  stat: 'Sum',
  from: moment().subtract(1, 'h').toDate().valueOf(),
  to: moment().toDate().valueOf(),
  queryId: 'test',
  nodeId: 'Z',
  aggregations: [{ operator: '=', type: 'string', stat: 'SUM' }],
  type: 'query' as StageTypes,
  source: 'cloudwatch' as QuerySourcesType,
  interval: 60,
  dataset: 'traces',
};

describe('kloudmate', () => {
  describe('queryData', () => {
    it('should work', async () => {
      const result = await queryData({
        ...defaultOptions,
        aggregation: undefined,
        datasourceId: '',
        time_range: { from: 0, to: 0 },
        workspaceId: '',
      });
      console.log(result);
      expect(result.length).toEqual(1);
      expect(result[0].values.length).toBeGreaterThan(0);
      expect(result[0].values.length).toEqual(result[0].timestamps.length);
    });
  });
});
