import moment from 'moment';
import _ from 'lodash';

const parseString = (str) => {
  if (str === null || str === '') return str;
  if (isFinite(str)) return parseFloat(str);
  return str;
};

export const renameRows = (rows, keys, prefix) =>
  rows.map((row) => {
    keys.forEach((gK, idx) => {
      row[gK] = row[`${prefix}_${idx}`];
      delete row[`${prefix}_${idx}`];
    });
    return row;
  });

export function formatSeriesData(rows, groupBy = []) {
  const groupKeys = groupBy.map((i) => i.field);
  const renamedRows = renameRows(rows, groupKeys, 'group');
  const groupedByTime = _.groupBy(renamedRows, 'time');

  const series = [];
  Object.keys(groupedByTime).forEach((time) => {
    const ts = moment.utc(time).valueOf();
    const group = {
      timestamp: ts,
      buckets: [],
    };
    series.push(group);
    // for a given timestamp each row is a metric of unique labels
    groupedByTime[time].forEach((item) => {
      // for each row, create labels based on the groupBy fields.
      // and create a new object with the rest of the fields as aggregates
      delete item.time;
      Object.keys(item).forEach((key) => {
        item[key] = parseString(item[key]);
      });
      const labels = groupKeys.reduce((acc, key) => {
        acc[key] = item[key];
        delete item[key];
        return acc;
      }, {});
      const value = {
        labels,
        aggregates: item,
      };
      group.buckets.push(value);
    });
  });
  return series;
}

//format the structure of aggregate query response.
export function formatAggregateData(rows, groupBy) {
  if (!rows.length) return [];

  const result = [];
  const groupKeys = (groupBy || []).map((i) => i.field);
  const renamedRows = renameRows(rows, groupKeys, 'group');
  for (let item of renamedRows) {
    Object.keys(item).forEach((key) => {
      item[key] = parseString(item[key]);
    });

    const labels = groupKeys.reduce((acc, key) => {
      acc[key] = item[key];
      delete item[key];
      return acc;
    }, {});

    result.push({
      labels,
      aggregates: item,
    });
  }
  return result;
}

// parse given string to seconds
export function parseInterval(interval) {
  if (interval) {
    if (typeof interval === 'number') return interval;
    const regex = /^(\d+)([smhdw])$/;
    const match = interval.match(regex);
    if (!match) return;
    const number = parseInt(match[1]);
    const unit = match[2];
    if (number && unit) {
      const now = moment.utc().startOf('day');
      now.add(number, unit);
      return now.diff(moment.utc().startOf('day'), 'seconds');
    }
  }
}
export default {
  formatSeriesData,
  formatAggregateData,
};
