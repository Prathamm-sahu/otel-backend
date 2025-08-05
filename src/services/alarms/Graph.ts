import { DepGraph } from 'dependency-graph';
import QueryClass from './exp/Query';
import ConditionExpressionClass from './exp/ConditionExpression';
import MathExpressionClass from './exp/MathExpression';
import ReducerExpressionClass from './exp/ReducerExpression';
import {
  AlarmRuleStep,
  ConditionExpression,
  Expression,
  MathExpression,
  Query,
  ReducerExpression,
  Stage,
  ExecutionResult,
  TimeRange,
} from './types';

class Graph {
  graph: DepGraph<Stage>;

  steps: AlarmRuleStep[];

  outputs: any[] = [];

  time_range: TimeRange;

  interval: number;

  constructor(steps: AlarmRuleStep[]) {
    this.graph = new DepGraph<Stage>();
    this.steps = steps;
    this.constructNodes();
  }

  constructNodes() {
    this.steps.forEach((value) => {
      let node;
      switch (value.type) {
        case 'query': {
          node = new QueryClass(value as Query);
          this.time_range = value.time_range;
          this.interval = value.interval;
          break;
        }
        case 'expression': {
          const config = {
            ...value,
            time_range: this.time_range,
            interval: this.interval,
          };
          switch ((value as Expression).expressionType) {
            case 'math': {
              node = new MathExpressionClass(config as MathExpression);
              break;
            }
            case 'reducer': {
              node = new ReducerExpressionClass(config as ReducerExpression);
              break;
            }
            case 'condition_expression': {
              node = new ConditionExpressionClass(
                config as ConditionExpression,
              );
              break;
            }
            default: {
              throw new Error('Invalid Expression type');
            }
          }
          break;
        }
        default: {
          throw new Error('Invalid Stage type');
        }
      }

      node.validate();
      this.graph.addNode(value.nodeId, node);
    });
  }

  constructDependencies() {
    const stageIds = this.graph.overallOrder();
    stageIds.forEach((stageId) => {
      const stage: Stage = this.graph.getNodeData(stageId);
      stage
        .constructDependencies()
        .forEach((dependency) => this.graph.addDependency(stageId, dependency));
    });
  }

  async execute() {
    const stageIds = this.graph.overallOrder();
    console.log('Stage order', { stageIds });

    const results: Record<string, ExecutionResult> = {};
    for (const stageId of stageIds) {
      const stage: Stage = this.graph.getNodeData(stageId);
      results[stageId] = await stage.evaluate(results);
    }
    return results;
  }
}

export default Graph;
