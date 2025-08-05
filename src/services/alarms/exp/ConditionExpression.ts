import ReducerExpression from './ReducerExpression';
import {
  ExpressionTypes,
  StageTypes,
  Condition,
  Frame,
  Expression,
  ConditionExpression,
  ExecutionResult,
  EvalMatch,
  TimeRange,
} from '../types';
import MathExpressionClass from './MathExpression';

export default class ConditionExpressionClass implements Expression {
  nodeId: string;

  type: StageTypes = 'expression';

  expressionType: ExpressionTypes = 'condition_expression';

  conditions: Condition[];

  dependencies: string[] = [];

  output: any = undefined;

  nextInput: any;

  time_range: TimeRange;

  interval: number;

  EVALUATORS: Record<string, string> = {
    gt: '>',
    lt: '<',
    eq: '==',
    neq: '!=',
    gte: '>=',
    lte: '<=',
  };

  OPERATORS: Record<string, string> = {
    and: '&&',
    or: '||',
  };

  constructor(config: ConditionExpression) {
    this.nodeId = config.nodeId;
    this.time_range = config.time_range;

    this.conditions = config.conditions.map((condition) => ({
      query: condition.query,
      reducer: condition.reducer,
      operator: condition.operator,
      evaluator: {
        type: condition.evaluator.type,
        params: condition.evaluator.params,
      },
    }));
  }

  validate() {
    this.conditions.forEach((condition, index) => {
      const prefix = `${this.expressionType}[${this.nodeId}][${index}]`;
      if (!condition.reducer) {
        throw new Error(`${prefix} - reducer is required`);
      }
      if (!condition.query) {
        throw new Error(`${prefix} - query is required`);
      }
      if (condition.operator) {
        if (!this.OPERATORS[condition.operator]) {
          throw new Error(`${prefix} - invalid operator`);
        }
      }
      if (!this.EVALUATORS[condition.evaluator.type]) {
        throw new Error(`${prefix} - invalid evaluator`);
      }
    });
    return { success: true };
  }

  // evaluate the evaluator condition with the reducer result
  // eslint-disable-next-line class-methods-use-this
  eval(condition: Condition, frame: Frame) {
    const value = frame.values[0];
    const paramVal = condition.evaluator.params[0];
    switch (condition.evaluator.type) {
      case 'gt': {
        return value > paramVal;
      }
      case 'lt': {
        return value < paramVal;
      }
      case 'gte': {
        return value >= paramVal;
      }
      case 'lte': {
        return value <= paramVal;
      }
      case 'eq': {
        return value === paramVal;
      }
      case 'neq': {
        return value !== paramVal;
      }
      default: {
        return false;
      }
    }
  }

  async evaluateV1(
    results: Record<string, ExecutionResult>,
  ): Promise<ExecutionResult> {
    console.log('Condition expression evaluate', {
      id: this.nodeId,
      deps: this.dependencies,
    });
    let firing = true;
    let noData = true;
    const matches: EvalMatch[] = [];
    const output: ExecutionResult = {
      type: 'number',
      nodeId: this.nodeId,
      frames: [],
    };
    /*
     * How do we handle multiple conditions with different queries?
     * Condition expression can have one or many conditions.
     * Each conditions can have one or many frames.
     * Goal: Generate unique alarm instances for each frame.
     *
     */
    for (const [index, condition] of this.conditions.entries()) {
      const queryData = results[condition.query];
      let firingCount = 0;
      // const noDataCount = 0;

      const reducer = new ReducerExpression({
        reducer: condition.reducer,
        nodeId: `${this.nodeId}${index}`,
        query: condition.query,
        type: 'expression',
        expressionType: 'reducer',
        time_range: this.time_range,
        interval: this.interval,
      });

      // evaluate each condition reducer
      const reducerResult = await reducer.evaluate(results);

      console.log('condition expression result', {
        reducerResult,
      });

      // for each frame from evaluation result, evaluate the condition evaluator
      reducerResult.frames.forEach((frame) => {
        const evalResult = this.eval(condition, frame);
        console.log('Eval result', { evalResult, frame, condition });
        if (evalResult) {
          matches.push({
            value: frame.values[0],
            metric: frame.name,
            labels: frame.labels,
          });
          firingCount += 1;
        }
      });

      const condFiring = firingCount > 0;
      const condNoData = queryData.frames.length === 0;

      // if (condNoData) {
      //   noDataCount = +1;
      // }

      if (index === 0) {
        firing = condFiring;
        noData = condNoData;
      }

      if (condition.operator === 'or') {
        firing = firing || condFiring;
        noData = noData || condNoData;
      } else {
        firing = firing && condFiring;
        noData = noData && condNoData;
      }

      if (condNoData) {
        matches.push({
          metric: 'noData',
        });
      }

      // if a condition is firing then value is 1 else 0
      let val = 0;
      if (firing) {
        val = 1;
      } else if (noData) {
        val = null;
      }

      const newFrame: Frame = {
        nodeId: `${this.nodeId}${index}`,
        type: 'number',
        name: this.nodeId,
        values: [val],
      };

      output.frames.push(newFrame);
    }
    console.log('condition expression output', { output, matches });
    return output;
  }

  async evaluate(
    results: Record<string, ExecutionResult>,
  ): Promise<ExecutionResult> {
    let mathExpr = '';
    const mathDeps: string[] = [];
    const mathDepResults: Record<string, ExecutionResult> = {};

    // reduce each condition first to evaluate values
    for (const [index, condition] of this.conditions.entries()) {
      const subNodeId = `${this.nodeId}${index}`;
      const reducer = new ReducerExpression({
        reducer: condition.reducer,
        nodeId: subNodeId,
        query: condition.query,
        type: 'expression',
        expressionType: 'reducer',
        time_range: this.time_range,
        interval: this.interval,
      });

      const reducerResult = await reducer.evaluate(results);

      mathDeps.push(subNodeId);
      mathDepResults[subNodeId] = reducerResult;

      const expr = `($${subNodeId} ${
        this.EVALUATORS[condition.evaluator.type]
      } ${condition.evaluator.params[0]})`;
      if (index === 0) {
        mathExpr = `${expr}`;
      } else {
        mathExpr = `${mathExpr} ${condition.operator || 'and'} ${expr} `;
      }
    }

    const math = new MathExpressionClass({
      nodeId: this.nodeId,
      type: 'expression',
      expressionType: 'math',
      expression: mathExpr,
      fromConditionExpression: true,
      time_range: this.time_range,
      interval: this.interval,
    });
    math.validate();
    math.constructDependencies();
    const res = await math.evaluate(mathDepResults);

    return res;
  }

  constructDependencies(): string[] {
    this.dependencies = this.conditions.map((condition) => condition.query);
    return this.dependencies;
  }
}
