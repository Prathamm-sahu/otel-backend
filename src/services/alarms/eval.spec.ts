import {
  queriesAndExpressionsEval,
  conditionEval,
  toTableData,
  run,
  executeQueriesAndExpressions,
} from './eval';
import { printTable } from './utils';
import { AlarmRule } from './types';
const alarm1 = require('./__mocks__/alarm1.json');
const alarm1Multi = require('./__mocks__/alarm1_multidiremsion.json');
const math1 = require('./__mocks__/math_single_dep.json');
const math2 = require('./__mocks__/math_multi_dep.json');
const high_error_api_gw = require('./__mocks__/high_error_api_gw.json');
const high_error_lambda = require('./__mocks__/high_error_lambda.json');
const alarmMathExpTest = require('./__mocks__/alarm-2q-math-reduce.json');
const invalid_query = require('./__mocks__/invalid_query.json');
const invalid_math = require('./__mocks__/invalid_math.json');
const invalid_condition = require('./__mocks__/invalid_condition.json');
const invalid_reducer = require('./__mocks__/invalid_reducer.json');
const mathDifferentLabels = require('./__mocks__/alarm-2q-math-different-labels.json');
const conditionExpression = require('./__mocks__/2q-condition-exp.json');
const invalidConditionTimeseries = require('./__mocks__/invalid_config_eval_condition_timeseries.json');
const km_query = require('./__mocks__/km_query.json');
const orCWCondition = require('./__mocks__/or_condition_cw.json');
const cwNoData = require('./__mocks__/cw_no_data.json');

describe('eval', () => {
  describe('queriesAndExpressionsEval', () => {
    it('should handle alarm1', async () => {
      const resp = await queriesAndExpressionsEval(alarm1 as AlarmRule);
      console.log(JSON.stringify(resp, null, 2));
    });
    it.each([
      {
        case: 'invalid query rule',
        rule: invalid_query,
        expected: 'query[A] - stat is required',
      },
      {
        case: 'invalid math rule',
        rule: invalid_math,
        expected: 'math[B] - expression is required',
      },
      {
        case: 'invalid condition rule',
        rule: invalid_condition,
        expected: 'condition_expression[C][1] - invalid evaluator',
      },
      {
        case: 'invalid reducer rule',
        rule: invalid_reducer,
        expected: 'reducer[B] - invalid reducer',
      },
    ])('$case', async ({ rule, expected }) => {
      try {
        await run(rule as AlarmRule);
      } catch (error) {
        // @ts-ignore
        expect(error.message).toEqual(expected);
      }
    });
    it('should handle OR condition', async () => {
      const resp = await queriesAndExpressionsEval(orCWCondition as AlarmRule);
      console.log(JSON.stringify(resp, null, 2));
    }, 30000);

    it('should cw handle no data', async () => {
      const resp = await queriesAndExpressionsEval(cwNoData as AlarmRule);
      console.log(JSON.stringify(resp, null, 2));
    });
  });
  describe('conditionEval', () => {
    it('should eval alarm1', async () => {
      const resp = await conditionEval(alarm1 as AlarmRule);
      const colData = toTableData(resp);
      printTable(colData);
    });

    it('should eval alarm1 multi dimension', async () => {
      const resp = await conditionEval(alarm1Multi as AlarmRule);
      const colData = toTableData(resp);
      printTable(colData);
    });

    it.each([
      { case: 'math with one dependency', rule: math1 },
      { case: 'math with multiple dependencies', rule: math2 },
      { case: 'high error api gateway', rule: high_error_api_gw },
      { case: 'high error lambda', rule: high_error_lambda },
    ])('$case', async ({ rule }) => {
      const resp = await conditionEval(rule as AlarmRule);
      console.log('result:', JSON.stringify(resp, null, 2));
      // console.log('dataframes', JSON.stringify(toTableData(resp), null, 2));
    });

    it('2 query with math and reducer', async () => {
      const resp = await conditionEval(alarmMathExpTest as AlarmRule);
      // console.log('result:', JSON.stringify(resp, null, 2));
      const colData = toTableData(resp);
      printTable(colData);
    });

    it('math with different labels', async () => {
      const resp = await conditionEval(mathDifferentLabels as AlarmRule);
      const colData = toTableData(resp);
      printTable(colData);
    });

    it('condition expression', async () => {
      const resp = await conditionEval(conditionExpression as AlarmRule);
      const colData = toTableData(resp);
      printTable(colData);
    });

    it('invalid condition timeseries', async () => {
      const resp = await conditionEval(invalidConditionTimeseries as AlarmRule);
      const colData = toTableData(resp);
      printTable(colData);
    });

    it('kloudmate query source', async () => {
      const resp = await conditionEval(km_query as AlarmRule);
      const colData = toTableData(resp);
      printTable(colData);
    });
  });

  describe('executeQueriesAndExpressions', () => {
    it('should execute queries and expressions', async () => {
      const rule: AlarmRule = {
        name: 'test',
        workspace_id: 'ws_k8EWAmpadGtU',
        evaluation_periods: 1,
        tags: [],
        alarm_params: [
          {
            queryId: 'A',
            interval: 300,
            workspaceId: 'test',
            stat: 'Maximum',
            type: 'query',
            metric: 'ConcurrentExecutions',
            nodeId: 'A',
            region: 'eu-west-2',
            dataset: 'metrics',
            filters: [],
            groupBy: [],
            orderBy: [],
            namespace: 'AWS/Lambda',
            dimensions: {
              FunctionName: ['*'],
            },
            time_range: {
              from: 86400,
              to: 0,
            },
            aggregation: {
              stat: 'AVG',
              field: '',
              operator: ''
            },
            datasourceId: 'acc_1Ur9VHeIBD14',
          },
        ],
        alarm_condition: 'A',
      };
      const resp = await executeQueriesAndExpressions(rule, new Date());
      // @ts-ignore
      const points = resp.A.frames.reduce((memo, frame) => {
        memo = memo = frame.values.length;
        return memo;
      }, 0);
      console.log('points:', points);
      // console.log(JSON.stringify(resp, null, 2));
    }, 30000);
  });
});
