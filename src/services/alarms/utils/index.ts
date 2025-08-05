import mustache from 'mustache';
import { MetricResult, CWQuery, KMQuery } from '../types';
import { Labels, Frame } from '../types';
import { AggregateResp } from '../../aggregation.service';
import moment from "moment/moment";

/**
 * Converts a Labels object into a string representation. Keys are sorted alphabetically.
 *
 * @param {Labels} labels - The labels object to convert.
 * @param {boolean} [noBrackets=false] - Whether to exclude curly brackets in the output string.
 * @returns {string} - The string representation of the labels.
 */
export const getLabelsString = (
  labels: Labels,
  noBrackets: boolean = false,
): string => {
  const keys = Object.keys(labels || {}).sort();
  const string = keys
    .reduce((acc, curr) => {
      const val = labels[curr];
      acc.push(`${curr}=${val}`);
      return acc;
    }, [])
    .join(', ');
  return noBrackets ? `${string}` : `{${string}}`;
};

// this is for testing
export const printTable = ({
  columns,
  values,
}: {
  columns: any[];
  values: any[];
}) => {
  const colWidths = columns.map((col) => col.length);
  values.forEach((row) => {
    row.forEach((val: any, i: any) => {
      colWidths[i] = Math.max(colWidths[i], val.length);
    });
  });

  const header = columns.map((col, i) => col.padEnd(colWidths[i])).join(' | ');
  const divider = colWidths.map((w) => '-'.repeat(w)).join('-+-');

  const rows: any = [];
  values.forEach((col, ri) => {
    col.forEach((c: string, ci: number) => {
      if (!rows[ci]) {
        rows[ci] = [];
      }
      rows[ci][ri] = c.padEnd(colWidths[ri]);
    });
  });

  console.log(
    `${header}\n${divider}\n${rows.map((r: any[]) => r.join('')).join('\n')}`,
  );
};

export function roundNumber(number: any) {
  if (number === null) return number;
  return Number.isInteger(number)
    ? number
    : Number((Math.round(number * 1000000) / 1000000).toFixed(6));
}

export const mergeMetrics = (metrics: string[]) => {
  const allMetrics = (metrics || []).reduce((curr, prev) => {
    return [...curr, ...(prev || '').split(',')];
  }, []);

  return [...new Set(allMetrics)];
};

export const createAlarmPreview = (
  nodeId: string,
  labels: Record<string, string>,
  value: number,
  metrics?: string[],
) => {
  return `[node='${nodeId}'${
    metrics?.length ? ` metric='${mergeMetrics(metrics).join(',')}' ` : ' '
  }labels='${getLabelsString(labels)}' value=${value}]`;
};

function isMultiDimensionExpression(dimensions: CWQuery['dimensions']) {
  return Object.values(dimensions).some((value) => {
    if (value.length > 1) {
      return true;
    }
    return value[0] === '*';
  });
}

function getLabels(label: string, query: CWQuery) {
  const dimensionKeys = Object.keys(query.dimensions).sort();
  const labels: { [key: string]: string } = {};
  dimensionKeys.forEach((key) => {
    const values = query.dimensions[key];
    if (values.length === 1 && values[0] !== '*') {
      // eslint-disable-next-line prefer-destructuring
      labels[key] = values[0];
    } else {
      values.forEach((val) => {
        if (val === label || val === '*') {
          labels[key] = label;
        } else if (label.includes(val)) {
          labels[key] = val;
        }
      });
    }
  });
  return labels;
}

export const buildDataFrames = (
  query: CWQuery,
  metricResult: MetricResult[],
) => {
  const frames: Frame[] = [];
  metricResult.forEach((result) => {
    const { label: Label, values: Values, timestamps: Timestamps } = result;
    // In case a multi-valued dimension is used and the cloudwatch query yields no values, create one empty time
    // series for each dimension value. Use that dimension value to expand the alias field
    if (Values.length === 0 && isMultiDimensionExpression(query.dimensions)) {
      let series = 0;
      let multiValuedDimension = '';
      Object.keys(query.dimensions).forEach((key) => {
        const values = query.dimensions[key];
        if (values.length > series) {
          series = values.length;
          multiValuedDimension = key;
        }
      });
      query.dimensions[multiValuedDimension].forEach((value) => {
        const labels: Record<string, string> = {
          [multiValuedDimension]: value,
        };
        Object.keys(query.dimensions).forEach((key) => {
          const values = query.dimensions[key];
          if (key !== multiValuedDimension && values.length > 0) {
            // eslint-disable-next-line prefer-destructuring
            labels[key] = values[0];
          }
        });
        const legend = getLegend(query.legendFormat, labels);
        frames.push({
          nodeId: query.nodeId,
          type: 'series',
          name: Label,
          labels,
          legend,
          values: [],
          timestamps: [],
          metadata: {
            id: result.id,
            metric: query.metric,
            values: [],
          },
        });
      });
    } else {
      const labels = getLabels(Label, query);
      const legend = getLegend(query.legendFormat, labels);
      frames.push({
        nodeId: query.nodeId,
        type: 'series',
        name: Label,
        labels,
        legend,
        values: Values.map(roundNumber),
        timestamps: Timestamps,
        metadata: {
          id: result.id,
          metric: query.metric,
          values: [],
        },
      });
    }
  });
  return frames;
};

export const getKMLabel = (labels, stat, field) => {
  const keys = Object.keys(labels);
  if (!keys.length) {
    return `${stat}(${field})`;
  }
  return keys.map((key) => `${key}=${labels[key]}`).join(', ');
};

// https://github.com/janl/mustache.js/issues/343
function deDot (obj: object) {
  const clone = {...obj};
  for (const k in clone) {
    if (k.indexOf('.')>0) {
      const nk = k.replaceAll('.', '~');
      delete Object.assign(clone, {[nk]: clone[k] })[k]
    }
    if (clone[k] instanceof Object) {
      deDot(clone[k])
    }
  }
  return clone;
}

export const getLegend = (legendFormat, labels) => {
  if (!legendFormat) {
    return undefined;
  }
  return mustache.render(legendFormat.replaceAll('.', '~'), deDot(labels));
};

export const buildKMDataFrames = (query: KMQuery, result: AggregateResp) => {
  const frames: Frame[] = [];

  if (
    (query.responseType === 'number' && !(result.aggregates || []).length) ||
    (query.responseType === 'series' && !(result.series || []).length)
  ) {
    const { stat, field } = query.aggregation;
    const aggKey = `${stat}(${field})`;
    frames.push({
      timestamps: query.responseType === 'series' ? [] : undefined,
      values: [],
      type: query.responseType,
      nodeId: query.nodeId,
      name: aggKey,
      labels: {},
      metadata: {
        metric: query.metric,
        values: [],
      },
    });
    return frames;
  }

  if ((result.aggregates || []).length) {
    result.aggregates.forEach((agg) => {
      const { labels, aggregates } = agg;
      const { stat, field } = query.aggregation;
      const aggKey = `${stat}(${field})`;
      const legend = getLegend(query.legendFormat, labels);
      frames.push({
        values: Object.values(aggregates),
        type: 'number',
        nodeId: query.nodeId,
        name: aggKey,
        labels,
        legend,
        metadata: {
          metric: query.metric,
          values: [],
        },
      });
    });

    return frames;
  }

  let aggKey: string;
  const framesHash: Record<string, Frame> = {};
  result.series.forEach((srs) => {
    const { buckets, timestamp } = srs;
    buckets.forEach((bucket) => {
      const { labels, aggregates } = bucket;
      const label = getKMLabel(
        labels,
        Object.keys(aggregates)[0],
        query.aggregation.field,
      );
      const legend = getLegend(query.legendFormat, labels);

      if (!framesHash[label]) {
        framesHash[label] = {
          timestamps: [],
          values: [],
          type: 'series',
          nodeId: query.nodeId,
          name: label,
          labels,
          legend,
          metadata: {
            metric: query.metric,
            values: [],
          },
        };
      }
      framesHash[label].timestamps.push(timestamp);
      framesHash[label].values.push(roundNumber(Object.values(aggregates)[0]));
    });
  });

  return Object.values(framesHash);
};


export const getMetricPeriod = (
    startTime: moment.Moment,
    endTime: moment.Moment,
    userPeriod?: number,
) => {
  const delta = endTime.diff(moment(startTime), 'seconds');
  const datapoints = Math.ceil(delta / 2000);
  const periods = getRetainedPeriods(moment(startTime));
  let period = periods[periods.length - 1];
  // eslint-disable-next-line no-plusplus
  for (let i = 0; i < periods.length; i++) {
    if (datapoints <= periods[i]) {
      period = periods[i];
      break;
    }
  }
  if (userPeriod && userPeriod > period) {
    period = userPeriod;
  }
  return period;
};


const getRetainedPeriods = (since: moment.Moment) => {
  const diff = moment().diff(since, 'days');
  if (diff > 455) {
    return [21600, 86400];
  } else if (diff > 63) {
    return [3600, 21600, 86400];
  } else if (diff > 15) {
    return [300, 600, 900, 3600, 21600, 86400];
  } else {
    return [60, 300, 600, 900, 3600, 21600, 86400];
  }
};