import { mean, max, min, sum, last } from 'lodash';

import {
  ExpressionTypes,
  StageTypes,
  Expression,
  Frame,
  ReducerExpression,
  ExecutionResult,
  TimeRange,
} from '../types';
import { roundNumber, createAlarmPreview } from '../utils';

export default class ReducerExpressionClass implements Expression {
  nodeId: string;

  type: StageTypes = 'expression';

  expressionType: ExpressionTypes = 'reducer';

  reducer: string;

  query: string;

  dependencies: string[] = [];

  time_range: TimeRange;

  interval: number;

  REDUCERS = {
    MEAN: 'mean',
    MAX: 'max',
    MIN: 'min',
    SUM: 'sum',
    LAST: 'last',
    COUNT: 'count',
  };

  constructor(config: ReducerExpression) {
    this.nodeId = config.nodeId;
    this.query = config.query;
    this.reducer = config.reducer;
    this.time_range = config.time_range;
    this.interval = config.interval;
  }

  constructDependencies(): string[] {
    this.dependencies = [this.query];
    return this.dependencies;
  }

  validate() {
    const prefix = `${this.expressionType}[${this.nodeId}]`;
    if (!Object.values(this.REDUCERS).find((x) => x === this.reducer)) {
      throw new Error(`${prefix} - invalid reducer`);
    }

    return { success: true };
  }

  async evaluate(
    results: Record<string, ExecutionResult>,
  ): Promise<ExecutionResult> {
    const depResult = results[this.query];

    if (!depResult) {
      throw new Error(`Depended var ${this.query} is not resolved`);
    }

    const output = depResult.frames.map((frame) => {
      let value = null;
      switch (this.reducer) {
        case this.REDUCERS.MEAN: {
          value = mean(frame.values);
          break;
        }
        case this.REDUCERS.MAX: {
          value = max(frame.values);
          break;
        }
        case this.REDUCERS.MIN: {
          value = min(frame.values);
          break;
        }
        case this.REDUCERS.SUM: {
          value = sum(frame.values);
          break;
        }
        case this.REDUCERS.LAST: {
          value = last(frame.values);
          break;
        }
        case this.REDUCERS.COUNT: {
          value = frame.values.length;
          break;
        }
        default: {
          throw new Error('Invalid reducer');
        }
      }
      const result: Frame = {
        values: frame.values.length ? [roundNumber(value)] : [],
        labels: frame.labels,
        name: this.nodeId,
        nodeId: this.nodeId,
        type: 'number',
        metadata: {
          ...frame.metadata,
        },
        alarmPreview: createAlarmPreview(
          this.nodeId,
          frame.labels,
          frame.values.length ? roundNumber(value) : undefined,
          frame.metadata?.metric ? [frame.metadata.metric] : [],
        ),
      };
      return result;
    });
    return {
      nodeId: this.nodeId,
      type: 'number',
      frames: output,
    };
  }
}
