import { countBy, maxBy } from 'lodash';
import { create, all } from 'mathjs';
import moment from 'moment';
import {
  ExpressionTypes,
  StageTypes,
  Expression,
  MathExpression,
  ExecutionResult,
  Frame,
  DataType,
  TimeRange,
} from '../types';
import {
  getLabelsString,
  roundNumber,
  createAlarmPreview,
  mergeMetrics,
} from '../utils';

const math = create(all);
const limitedParse = math.parse;

math.import(
  {
    import() {
      throw new Error('Function import is disabled');
    },
    createUnit() {
      throw new Error('Function createUnit is disabled');
    },
    evaluate() {
      throw new Error('Function evaluate is disabled');
    },
    parse() {
      throw new Error('Function parse is disabled');
    },
    simplify() {
      throw new Error('Function simplify is disabled');
    },
    derivative() {
      throw new Error('Function derivative is disabled');
    },
    ifNull: (value: number | undefined, fallback: number) =>
      value ?? fallback,
  },
  { override: true },
);

type FrameMetadata = {
  labels: Record<string, string>;
  timestamps: number[];
  metrics: string[];
  alarmPreview?: string[];
};

const isSubset = (array1: any[], array2: any[]) => {
  if (!array1.length || !array2.length) {
    return false;
  }
  return !array2.some((e2) => !array1.find((e1) => e1 === e2));
};

export const BUILTIN_VARIABLES = {
  RANGE: {
    regex: new RegExp('\\$range:(s|m|h|d)', 'g'),
    resolve: (match: string, config: MathExpression) => {
      const [_, unit] = match.split(':');
      const from = moment.utc(config.time_range.from);
      const to = moment.utc(config.time_range.to);
      return `${to.diff(from, unit as any)}`;
    },
  },
  INTERVAL: {
    regex: new RegExp('\\$interval:(s|m|h|d)', 'g'),
    resolve: (match: string, config: MathExpression) => {
      const [_, unit] = match.split(':');
      switch (unit) {
        case 'd':
          return `${config.interval / 86400}`;
        case 'h':
          return `${config.interval / 3600}`;
        case 'm':
          return `${config.interval / 60}`;
        case 's':
        default:
          return `${config.interval}`;
      }
    },
  },
  FROM: {
    regex: new RegExp('\\$from', 'g'),
    resolve: (match: string, config: MathExpression) => {
      return `${config.time_range.from}`;
    },
  },
  TO: {
    regex: new RegExp('\\$to', 'g'),
    resolve: (match: string, config: MathExpression) => {
      return `${config.time_range.to}`;
    },
  },
};

export default class MathExpressionClass implements Expression {
  nodeId: string;

  type: StageTypes = 'expression';

  expressionType: ExpressionTypes = 'math';

  config: MathExpression;

  expression: string;

  dependencies: string[] = [];

  fromConditionExpression?: boolean = false;

  time_range: TimeRange;

  interval: number;

  constructor(config: MathExpression) {
    this.nodeId = config.nodeId;
    this.config = config;
    this.time_range = config.time_range;
    this.interval = config.interval;
    this.expression = this.resolveBuiltInVariables(
      config.expression
        .replaceAll('&&', 'and')
        .replaceAll('||', 'or')
        .replaceAll(/!(\$[A-Z0-9]+)/g, 'not($1)'),
    );
    this.fromConditionExpression = config.fromConditionExpression;
  }

  constructDependencies(): string[] {
    const DEPENDENCY_REGEX = /(?<=\$)[A-Z0-9]+/g;
    const matches = this.expression.match(DEPENDENCY_REGEX);
    this.dependencies = [...new Set(matches || [])];
    return this.dependencies;
  }

  // eslint-disable-next-line class-methods-use-this
  validate() {
    const prefix = `${this.expressionType}[${this.nodeId}]`;
    if (!this.expression) {
      throw new Error(`${prefix} - expression is required`);
    }
    return { success: true };
  }

  isSingleSeries = (deps: ExecutionResult[]) =>
    !deps.some((dep) => dep.frames.length > 1);

  // eslint-disable-next-line class-methods-use-this
  static getCommonTimestamps(frames: Frame[]): number[] {
    const allTimestamps = frames.flatMap((frame) => frame.timestamps);

    if (frames.length === 1) {
      return allTimestamps;
    }

    if (allTimestamps.length === 0) {
      return [];
    }

    const timestampCount = countBy(allTimestamps);
    const maxCount = maxBy(Object.values(timestampCount));

    if (maxCount === 1 && frames.length > 1) {
      return [];
    }

    const commonTimestamps = Object.keys(timestampCount).filter(
      (key) => timestampCount[key] === maxCount,
    );

    return commonTimestamps.map((x) => parseInt(x, 10));
  }

  static transformTimeSeries = (
    timeSeries: Frame,
    commonTimestamps: number[],
  ): Frame => {
    const newTimeSeries: Record<number, number> = {};
    timeSeries.timestamps.forEach((t, i) => {
      newTimeSeries[t] = timeSeries.values[i];
    });

    Object.keys(newTimeSeries).forEach((key) => {
      const k = parseInt(key, 10);
      if (!commonTimestamps.includes(k)) {
        delete newTimeSeries[k];
      }
    });

    return {
      ...timeSeries,
      timestamps: Object.keys(newTimeSeries).map((x) => parseInt(x, 10)),
      values: Object.values(newTimeSeries),
    };
  };

  constructFrames = (
    array: number[][],
    resultType: DataType,
    frameMetadata: FrameMetadata[],
  ): Frame[] =>
    array.map((res, index) => {
      const result: Frame = {
        nodeId: this.nodeId,
        name: this.nodeId,
        type: resultType,
        values: res,
        metadata: {
          metric: mergeMetrics(frameMetadata[index].metrics).join(','),
          values: [],
        },
      };

      if (frameMetadata.length) {
        result.labels = frameMetadata[index].labels;
        result.timestamps = frameMetadata[index].timestamps;

        if (frameMetadata[index].alarmPreview) {
          result.alarmPreview = frameMetadata[index].alarmPreview.join(',');
        }
      }

      return result;
    });

/**
 * Checks if a frame's labels exist in the provided label hashes.
 * If the labels exist, it returns the existing labels and a flag indicating their existence.
 * If the labels do not exist, it returns the frame's labels and a flag indicating their non-existence.
 *
 * @param labelHashes - A record of label hashes containing count, metadata, and frames.
 * @param frame - The frame whose labels are to be checked.
 * @returns An object containing the labels, a flag indicating if the labels exist, and the hash.
 */
checkLabelExists = (
  labelHashes: Record<
    string,
    {
      count: number;
      metadata: FrameMetadata;
      frames: Record<number, Frame>;
    }
  >,
  frame: Frame,
) => {
  const hash = getLabelsString(frame.labels, true);

  for (const keyHash of Object.keys(labelHashes)) {
    const hashArr = hash.split(',');
    const keyHashArr = keyHash.split(',');

    if (isSubset(keyHashArr, hashArr) || isSubset(hashArr, keyHashArr)) {
      return keyHashArr.length > hashArr.length
        ? {
            labels: labelHashes[keyHash].metadata.labels,
            labelExists: true,
            hash: keyHash,
          }
        : {
            labels: frame.labels,
            labelExists: true,
            hash: keyHash,
          };
    }
  }
  return {
    labels: frame.labels,
    labelExists: false,
    hash,
  };
};

/**
 * Groups frames based on a hash created from their labels.
 * Frames with the same labels or a subset of the labels are grouped together.
 * Common timestamps are calculated within a group and values corresponding to uncommon timestamps are removed.
 *
 * @param depResults - Array of ExecutionResult objects containing frames to be grouped.
 * @returns An object where keys are label hashes and values are objects containing count, metadata, and frames.
 */
populateLabelHashes = (depResults: ExecutionResult[]) => {
  const labelHashes: Record<
    string,
    {
      count: number;
      metadata: FrameMetadata;
      frames: Record<number, Frame>;
    }
  > = {};

  depResults.forEach((dep, index) => {
    dep.frames.forEach((frame) => {
      const { labelExists, labels, hash } = this.checkLabelExists(
        labelHashes,
        frame,
      );

      if (labelExists) {
        labelHashes[hash].count++;
        labelHashes[hash].frames[index] = frame;
        labelHashes[hash].metadata.labels = labels;
        if (frame.metadata?.metric) {
          labelHashes[hash].metadata.metrics.push(frame.metadata.metric);
        }
      } else {
        labelHashes[hash] = {
          count: 1,
          metadata: {
            labels: frame.labels,
            timestamps: frame.timestamps,
            metrics: frame.metadata?.metric ? [frame.metadata.metric] : [],
          },
          frames: {
            [index]: frame,
          },
        };
      }
    });
  });

  return labelHashes;
};
  reorderFramesByLabels = (
    results: ExecutionResult[],
    resultType: DataType,
  ) => {
    let depResults = results;

    const labelHashes = this.populateLabelHashes(depResults);

    // delete labelhash that is not present at least once in each dependency
    Object.keys(labelHashes).forEach((key) => {
      if (labelHashes[key].count !== depResults.length) {
        delete labelHashes[key];
      }
    });

    if (resultType === 'series') {
      Object.keys(labelHashes).forEach((key) => {
        const labelHash = labelHashes[key];
        const frames = Object.values(labelHash.frames).filter(
          (dep) => dep.type === 'series',
        );

        const commonTimestamps =
          MathExpressionClass.getCommonTimestamps(frames);
        if (!commonTimestamps.length) {
          delete labelHashes[key];
        }

        Object.keys(labelHash.frames).forEach((_, frameIdx) => {
          const frame = labelHash.frames[frameIdx];
          if (frame.type === 'series') {
            labelHash.frames[frameIdx] =
              MathExpressionClass.transformTimeSeries(frame, commonTimestamps);
          }
        });

        labelHash.metadata.timestamps = commonTimestamps;
      });
    }

    // reset frames
    depResults = depResults.map((dep) => ({ ...dep, frames: [] }));

    const frameMetadata = Object.values(labelHashes).map(
      ({ frames, metadata }) => {
        Object.values(frames).forEach((frame, index) => {
          depResults[index].frames.push(frame);
        });

        return metadata;
      },
    );

    return { frameMetadata, depResults };
  };

  async evaluate(
    results: Record<string, ExecutionResult>,
  ): Promise<ExecutionResult> {
    const depResults = this.dependencies.map((id) => results[id]);
    const resultType: DataType = depResults.some((dep) => dep.type === 'series')
      ? 'series'
      : 'number';

    let deps = depResults;
    let frameMetadata: FrameMetadata[] = [];

    if (depResults.length === 0) {
      const prefix = `${this.expressionType}[${this.nodeId}]`;
      throw new Error(`${prefix} - at least one query/expression is required`);
    }

    // match labels for only multi series data
    if (!this.isSingleSeries(depResults)) {
      // reorder frames for math operation
      const res = this.reorderFramesByLabels(depResults, resultType);
      deps = res.depResults;
      frameMetadata = res.frameMetadata;

      if (!res.depResults.length) {
        return {
          nodeId: this.nodeId,
          type: resultType,
          frames: [],
        };
      }
    } else {
      let commonTimestamps: number[] = [];
      if (resultType === 'series') {
        const allFrames: Frame[] = deps
          .filter((dep) => dep.type === 'series')
          .flatMap((dep) => dep.frames);

        commonTimestamps = MathExpressionClass.getCommonTimestamps(allFrames);

        deps = deps.map((dep) => ({
          ...dep,
          frames: dep.frames.map((frame) =>
            frame.timestamps
              ? MathExpressionClass.transformTimeSeries(frame, commonTimestamps)
              : frame,
          ),
        }));
      }

      const labelHashes = this.populateLabelHashes(deps);

      frameMetadata.push({
        timestamps: commonTimestamps.length ? commonTimestamps : [],
        labels:
          Object.keys(labelHashes).length === 1
            ? Object.values(labelHashes)[0].metadata.labels
            : undefined,
        metrics: Object.values(labelHashes).flatMap((x) => x.metadata.metrics),
      });
    }

    let initializeVals: number[][] = [];

    if (resultType === 'number') {
      initializeVals = deps[0].frames.map((_) => Array(1).fill(0));
    } else {
      const seriesDep = deps.find((dep) => dep.type === 'series');
      initializeVals = seriesDep.frames.map((frame) =>
        Array(frame.values.length).fill(0),
      );
    }

    const res = initializeVals.map((frameValues, frameIndex) => {
      return frameValues.map((_, valueIndex) => {
        const mathNode = limitedParse(this.expression);
        const scope: Record<string, number> = {};

        deps.forEach((dep) => {
          scope[`$${dep.frames[frameIndex].nodeId}`] =
            dep.frames[frameIndex].values[
              dep.type === 'number' ? 0 : valueIndex
            ];

          if (resultType === 'number') {
            const alarmPreview = createAlarmPreview(
              dep.nodeId,
              frameMetadata[frameIndex].labels,
              dep.frames[frameIndex].values[valueIndex] || 0,
              frameMetadata[frameIndex].metrics,
            );
            if (
              frameMetadata[frameIndex].alarmPreview &&
              frameMetadata[frameIndex].alarmPreview.length
            ) {
              frameMetadata[frameIndex].alarmPreview.push(alarmPreview);
            } else {
              frameMetadata[frameIndex].alarmPreview = [alarmPreview];
            }
          }
        });

        let finalResult: number;
        try {
          finalResult = roundNumber(Number(mathNode.evaluate(scope)));
        } catch (e) {
          // if math expression is invalid then return undefined,
          // this would be case when math expression is invalid or scope has null value
          finalResult = undefined;
        }

        if (resultType === 'number') {
          frameMetadata[frameIndex].alarmPreview.push(
            createAlarmPreview(
              this.nodeId,
              frameMetadata[frameIndex].labels,
              finalResult,
              frameMetadata[frameIndex].metrics,
            ),
          );
        }

        return finalResult;
      });
    });

    const response: ExecutionResult = {
      nodeId: this.nodeId,
      type: resultType,
      frames: this.constructFrames(res, resultType, frameMetadata),
    };
    //
    // console.log('Math Expression result', {
    //   response,
    //   fromConditionExpression: this.fromConditionExpression,
    // });
    return response;
  }

  resolveBuiltInVariables = (expr: string): string => {
    let expression = expr;
    for (const { regex, resolve } of Object.values(BUILTIN_VARIABLES)) {
      expression = expression.replaceAll(regex, (match: string) =>
        resolve(match, this),
      );
    }

    return expression;
  };
}
