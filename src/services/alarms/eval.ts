import moment from 'moment';
import Graph from './Graph';
import { getLabelsString, getMetricPeriod } from './utils';
import {
  AlarmRule,
  EvalResult,
  EvalResults,
  ExecutionResults,
  Frame,
  Query,
  NumberValue,
} from './types';
import { State } from './enum';
import { parseInterval } from '../../utils/formatter';
import isNil from 'lodash/isNil';

const getState = (value: number | undefined) => {
  if (isNil(value) || Number.isNaN(value)) {
    return State.NoData;
  } else if (value === 0) {
    return State.Normal;
  }
  return State.Alerting;
};

const StateLabels = ['Normal', 'Pending', 'Alerting', 'NoData', 'Error'];

const extractEvalString = (frame: Frame) => {
  // if (!frame.metadata || !frame.metadata.values) {
  //   return null;
  // }

  // // TODO figure out how to get the metric name from query
  // if (frame.metadata.metric) {
  //   const evalStrings = frame.metadata.values.map((value) => {
  //     return `[node='${frame.nodeId}' metric='${
  //       frame.labels.metric
  //     }' labels=${getLabelsString(value.labels)} value=${value.value}]`;
  //   });
  //   return evalStrings.join(', ');
  // }
  // const evalStrings = frame.metadata.values.map((value) => {
  //   return `[node='${frame.nodeId}' labels='${getLabelsString(
  //     value.labels,
  //   )}' value=${value.value}]`;
  // });

  // return evalStrings.join(', ');
  return frame.alarmPreview || null;
};

const extractValues = (frame: Frame) => {
  if (!frame.metadata || !frame.metadata.values) {
    return null;
  }
  if (frame.metadata.metric) {
    return {};
  }
  return frame.metadata.values.reduce((memo, val) => {
    // eslint-disable-next-line no-param-reassign
    memo[val.nodeId] = val;
    return memo;
  }, {} as EvalResult['values']);
};

// run the query and expressions return condition results
async function executeCondition(
  rule: AlarmRule,
  now: Date,
): Promise<ExecutionResults> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-use-before-define
    const result = await executeQueriesAndExpressions(rule, now);
    const results: ExecutionResults = {
      noData: [],
      results: [],
    };
    const captures: NumberValue[] = [];

    Object.keys(result).forEach((key) => {
      const val = result[key];
      if (val.noData) {
        results.noData.push(key);
      }
      val.frames.forEach((frame) => {
        if (!frame.timestamps) {
          if (frame.values.length === 1) {
            captures.push({
              nodeId: frame.nodeId,
              value: frame.values[0],
              labels: frame.labels,
            });
          }
        }
      });
      if (key === rule.alarm_condition) {
        results.results = val.frames;
      }
    });

    // add value metadata to results. Helpful in sending alarms
    results.results.forEach((frame) => {
      const { labels, timestamps } = frame;
      const labelString = getLabelsString(labels);
      if (!timestamps || timestamps.length === 0) {
        // matching labels are equal labels, or when one set of labels includes the labels of the other.
        captures.forEach((capture) => {
          const capLabel = getLabelsString(capture.labels);
          if (
            labelString === capLabel ||
            labelString.includes(capLabel) ||
            capLabel.includes(labelString)
          ) {
            if (!frame.metadata?.values) {
              // eslint-disable-next-line no-param-reassign
              frame.metadata = {
                values: [],
              };
            }
            frame.metadata.values.push(capture);
          }
        });
      }
    });

    return results;
  } catch (e) {
    return {
      error: e as Error,
    };
  }
}

export const buildExpressionRequests = (rule: AlarmRule, now: Date) => {
  return rule.alarm_params.map((i) => {
    if (i.type === 'query') {
      const query = i as Query;
      const startTime = moment(now).subtract(query.time_range.from, 'seconds');
      const endTime = moment(now).subtract(query.time_range.to, 'seconds');
      query.time_range = {
        from: startTime.valueOf(),
        to: endTime.valueOf(),
      };
      const responseType = isNil(query.responseType)
        ? 'series'
        : query.responseType;

      query.interval =
        responseType === 'series'
          ?  getMetricPeriod(startTime, endTime, parseInterval(query.interval))
          : null;
      query.workspaceId = rule.workspace_id;
      query.responseType = responseType;

    }
    return i;
  });
};

// It will create Results (slice of Result) with a State extracted from each Frame.
//
// If the execResult error property is not nil, a single Error result will be returned.
// If there is no error and no results then a single NoData state Result will be returned.
//
// Each non-empty Frame must be a single Field of type Number and of length 1.
// Also, each Frame must be uniquely identified by its labels or a single Error result will be returned.
//
// Per Frame, data becomes a State based on the following rules:
//  - Empty or zero length Frames result in NoData.
//  - If a value:
//    - 0 results in Normal.
//    - Nonzero (e.g 1.2, NaN) results in Alerting.
//    - nil results in noData.
//    - else Error.
export const evaluateExecutionResult = (
  execResult: ExecutionResults,
  time: Date,
) => {
  const evalResults: EvalResults = [];

  if (execResult.error) {
    evalResults.push({
      state: State.Error,
      error: execResult.error.message,
      evaluatedAt: time,
    });
    return evalResults;
  }

  if (execResult.noData.length) {
    evalResults.push({
      state: State.NoData,
      evaluatedAt: time,
      labels: {
        nodes: execResult.noData.join(','),
      },
    });
    return evalResults;
  }

  if (execResult.results.length === 0) {
    evalResults.push({
      state: State.NoData,
      evaluatedAt: time,
    });
    return evalResults;
  }

  for (const frame of execResult.results) {
    if (frame.type === 'series') {
      evalResults.push({
        error: 'Only reduced data can be used as alarm condition',
        evaluatedAt: time,
        state: State.Error,
      });
      break;
    } else if (frame.values.length === 0) {
      evalResults.push({
        evaluatedAt: time,
        state: State.NoData,
        labels: frame.labels,
      });
    } else {
      const value = frame.values[0];
      const result: EvalResult = {
        evalString: extractEvalString(frame),
        evaluatedAt: time,
        state: getState(value),
        labels: frame.labels,
        values: extractValues(frame),
        value,
      };
      evalResults.push(result);
    }
  }

  // we want to make sure alarm instances are unique by labels. If duplicate
  // labels are found, we will return an error result.
  const usedLabels: Record<string, boolean> = {};
  evalResults.some((i) => {
    if (i.labels) {
      const labelsString = getLabelsString(i.labels);
      if (usedLabels[labelsString]) {
        evalResults.length = 0;
        evalResults.push({
          evaluatedAt: time,
          state: State.Error,
          labels: i.labels,
          error: `Found duplicate labels - ${labelsString}`,
        });
        return true;
      }
      usedLabels[labelsString] = true;
      return false;
    }
    return false;
  });

  return evalResults;
};

export const executeQueriesAndExpressions = async (
  rule: AlarmRule,
  now: Date,
) => {
  const steps = buildExpressionRequests(rule, now);
  const graph = new Graph(steps);
  graph.constructDependencies();
  return await graph.execute();
};

// executes queries and expressions and returns the result.
export const queriesAndExpressionsEval = (rule: AlarmRule, time?: Date) => {
  const now = time ?? new Date();
  return executeQueriesAndExpressions(rule, now);
};

// ConditionEval executes conditions and evaluates the result.
export const conditionEval = async (rule: AlarmRule, time?: Date) => {
  const now = time ?? new Date();
  const results = await executeCondition(rule, now);
  return evaluateExecutionResult(results, now);
};

// convert eval results to a columned format for display
export const toTableData = (results: EvalResult[]) => {
  const uniqueLabelKeys: any = {};
  results.forEach((result) => {
    Object.keys(result.labels ?? {}).forEach((key, index) => {
      uniqueLabelKeys[key] = {
        index,
      };
    });
  });

  const labelColumns = Object.keys(uniqueLabelKeys).sort();

  const frame = {
    columns: [...labelColumns, 'State', 'Detail'],
    values: Array.from({ length: labelColumns.length + 2 }, () => []),
  };

  results.forEach((result, idx) => {
    labelColumns.forEach((key, lidx) => {
      const col = frame.values[lidx];
      col[idx] = result.labels[key];
    });
    frame.values[labelColumns.length][idx] = StateLabels[result.state];
    if (result.error) {
      frame.values[labelColumns.length + 1][idx] = result.error;
    } else if (result.evalString) {
      frame.values[labelColumns.length + 1][idx] = result.evalString;
    }
  });

  return frame;
};

export const run = async (rule: AlarmRule, time?: Date) => {
  const now = time ?? new Date();
  const results = await executeQueriesAndExpressions(rule, now);
  return evaluateExecutionResult(results, now);
};
