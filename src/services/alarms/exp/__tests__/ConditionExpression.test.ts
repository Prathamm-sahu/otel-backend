import { ExpressionTypes, Condition } from '../../types';
import ConditionExpression from '../ConditionExpression';
import { getExecutionResult } from './__mocks__/inputs';

describe('Condition', () => {
  describe('evaluate', () => {
    describe('series', () => {
      it.each([
        {
          case: 'single series - single condition',
          executionResults: {
            A: getExecutionResult('A', 'series', 1),
          },
          conditions: [
            {
              query: 'A',
              reducer: 'mean',
              evaluator: {
                type: 'gt',
                params: [0],
              },
            },
          ] as Condition[],
          expectedFrameData: [
            {
              labels: {
                label1: '10',
                label2: '20',
                label3: '30',
              },
              timestamps: [],
              values: [1],
            },
          ],
        },
        {
          case: 'single series - multiple conditions',
          executionResults: {
            A: getExecutionResult('A', 'series', 1),
          },
          conditions: [
            {
              query: 'A',
              reducer: 'mean',
              evaluator: {
                type: 'gt',
                params: [0],
              },
            },
            {
              query: 'A',
              reducer: 'sum',
              evaluator: {
                type: 'gt',
                params: [1],
              },
            },
          ] as Condition[],
          expectedFrameData: [
            {
              labels: {
                label1: '10',
                label2: '20',
                label3: '30',
              },
              timestamps: [],
              values: [1],
            },
          ],
        },
        {
          case: 'multiple series - single condition',
          executionResults: {
            A: getExecutionResult('A', 'series', 2),
          },
          conditions: [
            {
              query: 'A',
              reducer: 'mean',
              evaluator: {
                type: 'gt',
                params: [0],
              },
            },
          ] as Condition[],
          expectedFrameData: [
            {
              labels: {
                label1: '10',
                label2: '20',
                label3: '30',
              },
              values: [1],
            },
            {
              labels: {
                label1: '11',
                label2: '21',
                label3: '31',
              },
              values: [1],
            },
          ],
        },
        {
          case: 'multiple series - multiple conditions',
          executionResults: {
            A: getExecutionResult('A', 'series', 2),
            B: getExecutionResult('B', 'series', 2),
          },
          conditions: [
            {
              query: 'A',
              reducer: 'mean',
              evaluator: {
                type: 'gt',
                params: [0],
              },
            },
            {
              operator: 'or',
              query: 'B',
              reducer: 'sum',
              evaluator: {
                type: 'gt',
                params: [1],
              },
            },
          ] as Condition[],
          expectedFrameData: [
            {
              labels: {
                label1: '10',
                label2: '20',
                label3: '30',
              },
              values: [1],
            },
            {
              labels: {
                label1: '11',
                label2: '21',
                label3: '31',
              },
              values: [1],
            },
          ],
        },
      ])(
        '$case should work',
        async ({ executionResults, conditions, expectedFrameData }) => {
          const condExpr = new ConditionExpression({
            interval: 0, time_range: { from: 0, to: 0 },
            nodeId: 'Z',
            type: 'expression',
            expressionType: 'condition_expression' as ExpressionTypes,
            conditions
          });
          condExpr.constructDependencies();
          // @ts-ignore
          const result = await condExpr.evaluate(executionResults);

          expect(
            // @ts-ignore
            result.frames.map((x) => ({
              labels: x.labels,
              values: x.values,
              timestamps: x.timestamps,
            })),
          ).toEqual(expectedFrameData);
        },
      );
    });

    describe('number', () => {
      it.each([
        {
          case: 'single number - single condition',
          executionResults: {
            A: getExecutionResult('A', 'number', 1),
          },
          conditions: [
            {
              query: 'A',
              reducer: 'mean',
              evaluator: {
                type: 'gt',
                params: [0],
              },
            },
          ] as Condition[],
          expectedFrameData: [
            {
              labels: {
                label1: '10',
                label2: '20',
                label3: '30',
              },
              timestamps: [],
              values: [1],
              alarmPreview:
                "[node='Z0' metric='Metric1' labels='{label1=10, label2=20, label3=30}' value=1],[node='Z' metric='Metric1' labels='{label1=10, label2=20, label3=30}' value=1]",
            },
          ],
        },
        {
          case: 'single number - multiple conditions',
          executionResults: {
            A: getExecutionResult('A', 'number', 1),
          },
          conditions: [
            {
              query: 'A',
              reducer: 'mean',
              evaluator: {
                type: 'gt',
                params: [0],
              },
            },
            {
              query: 'A',
              reducer: 'sum',
              evaluator: {
                type: 'gt',
                params: [1],
              },
            },
          ] as Condition[],
          expectedFrameData: [
            {
              labels: {
                label1: '10',
                label2: '20',
                label3: '30',
              },
              timestamps: [],
              values: [0],
              alarmPreview:
                "[node='Z0' metric='Metric1' labels='{label1=10, label2=20, label3=30}' value=1],[node='Z1' metric='Metric1' labels='{label1=10, label2=20, label3=30}' value=1],[node='Z' metric='Metric1' labels='{label1=10, label2=20, label3=30}' value=0]",
            },
          ],
        },
        {
          case: 'multiple number - single condition',
          executionResults: {
            A: getExecutionResult('A', 'number', 2),
          },
          conditions: [
            {
              query: 'A',
              reducer: 'mean',
              evaluator: {
                type: 'gt',
                params: [0],
              },
            },
          ] as Condition[],
          expectedFrameData: [
            {
              labels: {
                label1: '10',
                label2: '20',
                label3: '30',
              },
              values: [1],
              alarmPreview:
                "[node='Z0' metric='Metric1' labels='{label1=10, label2=20, label3=30}' value=1],[node='Z' metric='Metric1' labels='{label1=10, label2=20, label3=30}' value=1]",
            },
            {
              labels: {
                label1: '11',
                label2: '21',
                label3: '31',
              },
              values: [1],
              alarmPreview:
                "[node='Z0' metric='Metric1' labels='{label1=11, label2=21, label3=31}' value=2],[node='Z' metric='Metric1' labels='{label1=11, label2=21, label3=31}' value=1]",
            },
          ],
        },
        {
          case: 'multiple number - multiple conditions',
          executionResults: {
            A: getExecutionResult('A', 'number', 2),
            B: getExecutionResult('B', 'number', 2),
          },
          conditions: [
            {
              query: 'A',
              reducer: 'mean',
              evaluator: {
                type: 'gt',
                params: [0],
              },
            },
            {
              operator: 'or',
              query: 'B',
              reducer: 'sum',
              evaluator: {
                type: 'gt',
                params: [1],
              },
            },
          ] as Condition[],
          expectedFrameData: [
            {
              labels: {
                label1: '10',
                label2: '20',
                label3: '30',
              },
              values: [1],
              alarmPreview:
                "[node='Z0' metric='Metric1' labels='{label1=10, label2=20, label3=30}' value=1],[node='Z1' metric='Metric1' labels='{label1=10, label2=20, label3=30}' value=1],[node='Z' metric='Metric1' labels='{label1=10, label2=20, label3=30}' value=1]",
            },
            {
              labels: {
                label1: '11',
                label2: '21',
                label3: '31',
              },
              values: [1],
              alarmPreview:
                "[node='Z0' metric='Metric1' labels='{label1=11, label2=21, label3=31}' value=2],[node='Z1' metric='Metric1' labels='{label1=11, label2=21, label3=31}' value=2],[node='Z' metric='Metric1' labels='{label1=11, label2=21, label3=31}' value=1]",
            },
          ],
        },
      ])(
        '$case should work',
        async ({ executionResults, conditions, expectedFrameData }) => {
          const condExpr = new ConditionExpression({
            nodeId: 'Z',
            type: 'expression',
            expressionType: 'condition_expression' as ExpressionTypes,
            conditions,
            interval: 0, time_range: { from: 0, to: 0 },
          });
          condExpr.constructDependencies();
          // @ts-ignore
          const result = await condExpr.evaluate(executionResults);
          expect(
              // @ts-ignore
            result.frames.map((x) => ({
              labels: x.labels,
              values: x.values,
              timestamps: x.timestamps,
              alarmPreview: x.alarmPreview,
            })),
          ).toEqual(expectedFrameData);
        },
      );
    });
  });
});
