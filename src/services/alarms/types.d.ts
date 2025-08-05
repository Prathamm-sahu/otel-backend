export type StageTypes = 'query' | 'expression';
export type QuerySourcesType = 'cloudwatch' | 'kloudmate';
export type TimeRange = {
  from: number;
  to: number;
};
export type ExpressionTypes = 'reducer' | 'math' | 'condition_expression';
export type Dimension = Record<string, string[]>;
export type Labels = Record<string, string>;

export type Datasource = {
  type: QuerySourcesType;
  id: string;
}

export type CWQuery = {
  workspaceId: string;
  queryId: string;
  nodeId: string;
  legendFormat?: string;
  type: StageTypes;
  datasourceId: string;
  time_range: TimeRange;
  dimensions: Dimension;
  region: string;
  namespace: string;
  metric: string;
  interval?: number;
  stat: string;
  responseType?: DataType;
};

export type Query = CWQuery | KMQuery;

export interface Expression {
  nodeId: string;
  type: StageTypes;
  expressionType: ExpressionTypes;
  time_range: TimeRange;
  interval: number;
}

export interface ReducerExpression extends Expression {
  reducer: string;
  query: string;
}

export interface MathExpression extends Expression {
  expression: string;
  fromConditionExpression?: boolean;
}

export interface ConditionExpression extends Expression {
  conditions: Condition[];
}

export type EvaluatorTypes = 'gt' | 'lt' | 'gte' | 'lte' | 'eq' | 'neq';

export type Evaluator = {
  type: EvaluatorTypes;
  params: number[];
};

export type ConditionOperators = 'or' | 'and';

export type Condition = {
  query: string;
  reducer: string;
  evaluator: Evaluator;
  operator?: ConditionOperators;
};

export type DataType = 'series' | 'number';

export interface Stage {
  nodeId: string;
  type: StageTypes;
  source?: 'cloudwatch';
  dependencies: string[];
  validate(): { success: boolean; msg?: string };
  evaluate(results: Record<string, ExecutionResult>): any;
  constructDependencies(): string[];
}

export type Tag = {
  name: string;
  value: string;
};

export type AlarmRuleStep =
  | Query
  | ReducerExpression
  | MathExpression
  | ConditionExpression;

export type AlarmRule = {
  name: string;
  description?: string;
  workspace_id: string;
  evaluation_periods: number;
  interval_seconds?: number;
  tags: Tag[];
  alarm_params: AlarmRuleStep[];
  alarm_condition: string;
  no_data_state?: string;
  eval_error_state?: string;
};

export type Frame = {
  nodeId: string;
  name: string;
  legend?: string;
  type: DataType;
  labels?: Record<string, string>;
  timestamps?: number[];
  values: (number | null)[];
  metadata?: {
    id?: string;
    metric?: string;
    values: NumberValue[];
  };
  alarmPreview?: string;
};

export type ExecutionResults = {
  error?: Error;
  noData?: string[]; // NoData contains the nodes that returned no data.
  results?: Frame[];
};

export type ExecutionResult = {
  nodeId: string;
  type: DataType;
  error?: Error;
  noData?: string[];
  frames?: Frame[];
};

export type EvalResult = {
  labels?: Labels;
  state: number;
  error?: string;
  evaluatedAt: Date;
  evalString?: string; // string representation of evaluation data
  values?: Record<string, NumberValue>;
  value?: number;
};

export type EvalResults = EvalResult[];

export type EvalMatch = {
  value?: Number;
  labels?: Labels;
  metric: string;
};

export type NumberValue = {
  nodeId: string;
  labels: Labels;
  value: number;
};

// export type State = {
//   alarmId: string;
//   startAt: Date;
//   endsAt: Date;
//   state: string;
//   stateReason: string;
//   prevState?: string;
//   prevStateAt?: Date;
//   labels?: Labels;
// };

type Aggregation = {
  stat: string;
  operator: string;
  field?: string;
  label?: string;
};

type Filter = {
  operator: string;
  field: string;
  type: string;
};

type GroupBy = {
  field: string;
  type: string;
};

type OrderBy = {
  field: string;
  order: string;
};

export type KMQuery = {
  workspaceId: string;
  legendFormat?: string;
  type: StageTypes;
  datasourceId: string;
  nodeId: string;
  queryId: string;
  label?: string;
  metric: string;
  dataset: string;
  aggregation: Aggregation;
  filters?: Filter[];
  interval: number;
  groupBy?: GroupBy[];
  orderBy?: OrderBy[];
  limit?: string;
  time_range: TimeRange;
  responseType?: DataType;
  exp?: string;
  query_type?: string;
  promql_query_type?: string;
};

export type MetricResult = {
  id: string;
  label: string;
  timestamps: number[];
  values: number[];
};
