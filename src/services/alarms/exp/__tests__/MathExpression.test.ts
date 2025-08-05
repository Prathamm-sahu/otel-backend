import MathExpression from '../MathExpression';
import { getExecutionResult } from './__mocks__/inputs';

describe('Math', () => {
  describe('evaluate', () => {
    describe('series', () => {
      it.each([
        {
          case: 'single series',
          executionResults: {
            A: getExecutionResult('A', 'series', 1),
            B: getExecutionResult('B', 'series', 1),
          },
          expression: '$A / $B',
          expectedFrameData: [
            {
              labels: {
                label1: "10",
                label2: "20",
                label3: "30",
              },
              timestamps: [
                1000000000001, 1000000000002, 1000000000003, 1000000000005,
              ],
              values: [1, 1, 1, 1],
            },
          ],
        },
        {
          case: 'multi series',
          executionResults: {
            A: getExecutionResult('A', 'series', 2),
            B: getExecutionResult('B', 'series', 2),
          },
          expression: '$A + $B',
          expectedFrameData: [
            {
              labels: {
                label1: '10',
                label2: '20',
                label3: '30',
              },
              values: [2, 4, 6, 8],
              timestamps: [
                1000000000001, 1000000000002, 1000000000003, 1000000000005,
              ],
            },
            {
              labels: {
                label1: '11',
                label2: '21',
                label3: '31',
              },
              values: [4, 6, 8, 10],
              timestamps: [
                1000000000002, 1000000000003, 1000000000004, 1000000000005,
              ],
            },
          ],
        },
        {
          case: 'single series',
          executionResults: {
            A: getExecutionResult('A', 'series', 1),
            B: getExecutionResult('B', 'series', 1),
          },
          expression: '$A + $B / 2',
          expectedFrameData: [
            {
              labels: {
                label1: "10",
                label2: "20",
                label3: "30",
              },
              timestamps: [
                1000000000001, 1000000000002, 1000000000003, 1000000000005,
              ],
              values: [1.50, 3, 4.50, 6],
            },
          ],
        },
        {
          case: 'single series - single dep',
          executionResults: {
            A: getExecutionResult('A', 'series', 1),
          },
          expression: '$A + 1',
          expectedFrameData: [
            {
              labels: {
                label1: "10",
                label2: "20",
                label3: "30",
              },
              timestamps: [
                1000000000001, 1000000000002, 1000000000003, 1000000000005,
              ],
              values: [2, 3, 4, 5],
            },
          ],
        },
        {
          case: 'single series - multi dep - diff labels',
          executionResults: {
            A: getExecutionResult('A', 'series', 1, true),
            B: getExecutionResult('B', 'series', 1, true),
          },
          expression: '$A + $B',
          expectedFrameData: [
            {
              labels: undefined,
              timestamps: [
                1000000000001, 1000000000002, 1000000000003, 1000000000005,
              ],
              values: [2, 4, 6, 8],
            },
          ],
        },
      ])(
        'should work',
        async ({ executionResults, expression, expectedFrameData }) => {
          const mathExpr = new MathExpression({
            expression,
            nodeId: 'Z',
            type: 'expression',
            expressionType: 'math',
            time_range: { from: 1000000000000, to: 1000000000006 },
            interval: 1,
          });
          mathExpr.constructDependencies();
          // @ts-ignore
          const result = await mathExpr.evaluate(executionResults);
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
          case: 'single number',
          executionResults: {
            A: getExecutionResult('A', 'number', 1),
            B: getExecutionResult('B', 'number', 1),
          },
          expression: '$A + $B / 2',
          expectedFrameData: [
            {
              labels: {
                label1: "10",
                label2: "20",
                label3: "30",
              },
              timestamps: [],
              values: [1.50],
              alarmPreview: "[node='A' metric='Metric1' labels='{label1=10, label2=20, label3=30}' value=1],[node='B' metric='Metric1' labels='{label1=10, label2=20, label3=30}' value=1],[node='Z' metric='Metric1' labels='{label1=10, label2=20, label3=30}' value=1.5]",
            },
          ],
        },
        {
          case: 'multi number',
          executionResults: {
            A: getExecutionResult('A', 'number', 2),
            B: getExecutionResult('B', 'number', 2),
          },
          expression: '$A + $B',
          expectedFrameData: [
            {
              labels: {
                label1: '10',
                label2: '20',
                label3: '30',
              },
              values: [2],
              alarmPreview: "[node='A' metric='Metric1' labels='{label1=10, label2=20, label3=30}' value=1],[node='B' metric='Metric1' labels='{label1=10, label2=20, label3=30}' value=1],[node='Z' metric='Metric1' labels='{label1=10, label2=20, label3=30}' value=2]"
            },
            {
              labels: {
                label1: '11',
                label2: '21',
                label3: '31',
              },
              values: [4],
              alarmPreview: "[node='A' metric='Metric1' labels='{label1=11, label2=21, label3=31}' value=2],[node='B' metric='Metric1' labels='{label1=11, label2=21, label3=31}' value=2],[node='Z' metric='Metric1' labels='{label1=11, label2=21, label3=31}' value=4]"
            },
          ],
        },
        {
          case: 'multi number with condition',
          executionResults: {
            A: getExecutionResult('A', 'number', 2),
            B: getExecutionResult('B', 'number', 2),
          },
          expression: '($A + $B) > 2',
          expectedFrameData: [
            {
              labels: {
                label1: '10',
                label2: '20',
                label3: '30',
              },
              values: [0],
              alarmPreview: "[node='A' metric='Metric1' labels='{label1=10, label2=20, label3=30}' value=1],[node='B' metric='Metric1' labels='{label1=10, label2=20, label3=30}' value=1],[node='Z' metric='Metric1' labels='{label1=10, label2=20, label3=30}' value=0]",
            },
            {
              labels: {
                label1: '11',
                label2: '21',
                label3: '31',
              },
              values: [1],
              alarmPreview: "[node='A' metric='Metric1' labels='{label1=11, label2=21, label3=31}' value=2],[node='B' metric='Metric1' labels='{label1=11, label2=21, label3=31}' value=2],[node='Z' metric='Metric1' labels='{label1=11, label2=21, label3=31}' value=1]"
            },
          ],
        },
      ])(
        '$case should work',
        async ({ executionResults, expression, expectedFrameData }) => {
          const mathExpr = new MathExpression({
            expression,
            nodeId: 'Z',
            type: 'expression',
            expressionType: 'math',
            time_range: { from: 1000000000000, to: 1000000000006 },
            interval: 1,
          });
          mathExpr.constructDependencies();
          const result = await mathExpr.evaluate(executionResults);

          expect(
            // @ts-ignore
            result.frames.map((x) => ({
              labels: x.labels,
              values: x.values,
              timestamps: x.timestamps,
              alarmPreview: x.alarmPreview
            })),
          ).toEqual(expectedFrameData);
        },
      );

      it('should handle default value', async () => {
        const mathExpr = new MathExpression({
          expression: '$A + ifNull($B,1)',
          nodeId: 'A',
          type: 'expression',
          expressionType: 'math',
          time_range: { from: 1000000000000, to: 1000000000006 },
          interval: 1,
        });
        mathExpr.constructDependencies();
        const result = await mathExpr.evaluate({
          A: {
            type: 'number',
            nodeId: 'A',
            frames: [{
              type: 'number',
              labels: {},
              values: [4],
              timestamps: [1],
              nodeId: 'A',
              name: 'A',
              metadata: { metric: 'Metric1', values: [] },
            }],
          },
          B: {
            type: 'number',
            nodeId: 'B',
            frames: [{
              type: 'number',
              labels: {},
              values: [],
              timestamps: [],
              nodeId: 'B',
              name: 'B',
              metadata: { metric: 'Metric1', values: [] },
            }],
          }
        });
        console.log(result)
      });

    });

    describe('number and series', () => {
      it.each([
        {
          case: 'number + series',
          executionResults: {
            A: getExecutionResult('A', 'number', 1),
            B: getExecutionResult('B', 'series', 1),
          },
          expression: '$A + $B / 2',
          expectedFrameData: [
            {
              "values": [1.5, 2, 2.5, 3],
              "labels": { "label1": "10", "label2": "20", "label3": "30" },
              "timestamps": [
                1000000000001, 1000000000002, 1000000000003, 1000000000005
              ]
            }
          ],
        },
        {
          case: 'series + number',
          executionResults: {
            A: getExecutionResult('A', 'series', 1),
            B: getExecutionResult('B', 'number', 1),
          },
          expression: '$A + $B / 2',
          expectedFrameData: [
            {
              "values": [1.5, 2.5, 3.5, 4.5],
              "labels": { "label1": "10", "label2": "20", "label3": "30" },
              "timestamps": [
                1000000000001, 1000000000002, 1000000000003, 1000000000005
              ]
            }
          ],
        },
        {
          case: 'multi-dimension series + number',
          executionResults: {
            A: getExecutionResult('A', 'series', 2),
            B: getExecutionResult('B', 'number', 1),
          },
          expression: '$A + $B / 2',
          expectedFrameData: [
            {
              "values": [1.5, 2.5, 3.5, 4.5],
              "labels": { "label1": "10", "label2": "20", "label3": "30" },
              "timestamps": [
                1000000000001, 1000000000002, 1000000000003, 1000000000005
              ]
            }
          ],
        },
        {
          case: 'multi-dimension series + multi dimension number',
          executionResults: {
            A: getExecutionResult('A', 'series', 2),
            B: getExecutionResult('B', 'number', 2),
          },
          expression: '$A + $B / 2',
          expectedFrameData: [
            {
              "values": [1.5, 2.5, 3.5, 4.5],
              "labels": { "label1": "10", "label2": "20", "label3": "30" },
              "timestamps": [
                1000000000001, 1000000000002, 1000000000003, 1000000000005
              ]
            },
            {
              "values": [3, 4, 5, 6],
              "labels": { "label1": "11", "label2": "21", "label3": "31" },
              "timestamps": [
                1000000000002, 1000000000003, 1000000000004, 1000000000005
              ]
            }
          ],
        },
        {
          case: 'series + multi dimension number',
          executionResults: {
            A: getExecutionResult('A', 'series', 1),
            B: getExecutionResult('B', 'number', 2),
          },
          expression: '$A + $B / 2',
          expectedFrameData: [
            {
              "values": [1.5, 2.5, 3.5, 4.5],
              "labels": { "label1": "10", "label2": "20", "label3": "30" },
              "timestamps": [
                1000000000001, 1000000000002, 1000000000003, 1000000000005
              ]
            },
          ],
        },
      ])(
        '$case should work',
        async ({ executionResults, expression, expectedFrameData }) => {
          const mathExpr = new MathExpression({
            expression,
            nodeId: 'Z',
            type: 'expression',
            expressionType: 'math',
            time_range: { from: 1000000000000, to: 1000000000006 },
            interval: 1,
          });
          mathExpr.constructDependencies();
          const result = await mathExpr.evaluate(executionResults);

          expect(
             // @ts-ignore
            result.frames.map((x) => ({
              labels: x.labels,
              values: x.values,
              timestamps: x.timestamps,
              alarmPreview: x.alarmPreview
            })),
          ).toEqual(expectedFrameData);
        },
      );
    });

    describe('&&/|| symbols', () => {
      it.each([
        {
          case: '1',
          executionResults: {
            A: getExecutionResult('A', 'number', 1),
          },
          expression: '$A && ($A || !$A)',
          expectedFrameData: [
            {
              "values": [1],
              timestamps: [],
              "labels": { "label1": "10", "label2": "20", "label3": "30" },
              "alarmPreview": "[node='A' metric='Metric1' labels='{label1=10, label2=20, label3=30}' value=1],[node='Z' metric='Metric1' labels='{label1=10, label2=20, label3=30}' value=1]"
            }
          ],
        },
      ])(
        '$case should work',
        async ({ executionResults, expression, expectedFrameData }) => {
          const mathExpr = new MathExpression({
            expression,
            nodeId: 'Z',
            type: 'expression',
            expressionType: 'math',
            time_range: { from: 1000000000000, to: 1000000000006 },
            interval: 1,
          });
          mathExpr.constructDependencies();
          const result = await mathExpr.evaluate(executionResults);

          expect(
            // @ts-ignore
            result.frames.map((x) => ({
              labels: x.labels,
              values: x.values,
              timestamps: x.timestamps,
              alarmPreview: x.alarmPreview
            })),
          ).toEqual(expectedFrameData);
        },
      );
    });

  });
});
