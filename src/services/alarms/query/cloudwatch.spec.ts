/* eslint-disable */
import { buildSearchExpression } from './cloudwtach';
import { QuerySourcesType, StageTypes } from '../types';

const defaultOptions = {
  region: 'ap-south-1',
  accountId: '123',
  namespace: 'AWS/Lambda',
  metric: 'Invocations',
  stat: 'Average',
  from: new Date('2020-01-01').getTime(),
  to: new Date('2020-01-02').getTime(),
  period: 300,
  queryId: 'test',
  nodeId: '',
  type: 'query' as StageTypes,
  source: 'cloudwatch' as QuerySourcesType,
};

describe('cloudwatch', () => {
  describe('buildSearchExpression', () => {
    it('should successfully build search expression with wildcard', () => {
      const expression = buildSearchExpression({
        ...defaultOptions,
        dimensions: {
          FunctionName: ['*'],
        },
      });
      expect(expression).toEqual(
        `REMOVE_EMPTY(SEARCH('{\"AWS/Lambda\",\"FunctionName\"} MetricName=\"Invocations\"', 'Average', 300))`,
      );
    });
    it('should successfully build search expression with single dimension', () => {
      const expression = buildSearchExpression({
        ...defaultOptions,
        dimensions: {
          FunctionName: ['FooBar'],
        },
      });
      expect(expression).toEqual(
        `REMOVE_EMPTY(SEARCH('{\"AWS/Lambda\",\"FunctionName\"} MetricName=\"Invocations\" \"FunctionName\"=\"FooBar\"', 'Average', 300))`,
      );
    });
    it('should successfully build search expression with single dimension multiple values', () => {
      const expression = buildSearchExpression({
        ...defaultOptions,
        dimensions: {
          FunctionName: ['FooBar', 'FooBar2'],
        },
      });
      expect(expression).toEqual(
        `REMOVE_EMPTY(SEARCH('{\"AWS/Lambda\",\"FunctionName\"} MetricName=\"Invocations\" (\"FunctionName\"=\"FooBar\" OR \"FunctionName\"=\"FooBar2\")', 'Average', 300))`,
      );
    });
    it('should successfully build search expression with multiple dimensions', () => {
      const expression = buildSearchExpression({
        nodeId: '',
        ...defaultOptions,
        dimensions: {
          FunctionName: ['FooBar', 'FooBar2'],
          ResourceName: ['Something'],
        },
      });
      expect(expression).toEqual(
        `REMOVE_EMPTY(SEARCH('{\"AWS/Lambda\",\"FunctionName\",\"ResourceName\"} MetricName=\"Invocations\" (\"FunctionName\"=\"FooBar\" OR \"FunctionName\"=\"FooBar2\") \"ResourceName\"=\"Something\"', 'Average', 300))`,
      );
    });
    it('should successfully build search expression with multiple dimensions with wildcard', () => {
      const expression = buildSearchExpression({
        nodeId: '',
        ...defaultOptions,
        namespace: 'AWS/ES',
        metric: 'CPUUtilization',
        stat: 'Maximum',
        dimensions: {
          ClientId: ['169182397416'],
          DomainName: ['*'],
          NodeId: ['*'],
        },
      });
      expect(expression).toEqual(
        `REMOVE_EMPTY(SEARCH('{\"AWS/ES\",\"ClientId\",\"DomainName\",\"NodeId\"} MetricName=\"CPUUtilization\" \"ClientId\"=\"169182397416\"', 'Maximum', 300))`,
      );
    });
  });
});
