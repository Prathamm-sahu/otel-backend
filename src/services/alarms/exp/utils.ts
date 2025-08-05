import moment from 'moment';
import { TimeRange } from '../types';

export function transformOutput(output: any) {
  if (typeof output === 'boolean') {
    return +output;
  }
  return output;
}

export function prepareInput(input: any) {
  if (input.dataType === 'number' || input.dataType === 'series') {
    return input;
  }

  if (typeof input === 'number') {
    return {
      dataType: 'number',
      data: [input],
    };
  }

  if (input.length > 0) {
    if (typeof input[0] === 'number') {
      return {
        dataType: 'number',
        data: input,
      };
    } else {
      return {
        dataType: 'series',
        data: input,
      };
    }
  } else {
    return {
      dataType: 'number',
      data: [],
    };
  }
}

export function getTimeFromTimeRange(range: TimeRange) {
  const { from, to } = range;
  const fromMoment = moment.utc().subtract(from, 'seconds');
  const toMoment = moment().utc().subtract(to, 'seconds');

  return {
    from: fromMoment.toDate(),
    to: toMoment.toDate(),
  };
}
