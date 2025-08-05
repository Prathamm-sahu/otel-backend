import { object, string, number, array, lazy, mixed } from 'yup';
import {
  aggregateFunctions,
  dataTypes,
  INSTRUMENT,
  orderMap,
} from '../constants';
import { timeRangeSchema } from './common';
import { filterSchema } from './filters';
import { rumSessionId } from './rum';

const commonAggregateQuerySchema = object({
  workspaceId: string().required(),
  interval: lazy((val) => {
    if (typeof val === 'number') return number().min(1);
    return string().matches(/^(\d+)([smhdw])$/);
  }),
  filterCondition: string().uppercase().oneOf(['AND', 'OR']).default('AND'),

  groupBy: array(
    object({
      field: string().required(),
      type: string().required().lowercase().oneOf(Object.values(dataTypes)),
    }),
  ),

  orderBy: array(
    object({
      field: string().required(),
      order: string().required().oneOf(Object.values(orderMap)),
    }),
  ),

  limit: number(),

  // match: object().when('$parent', {
  //   is: (parent) => parent !== undefined,
  //   then: object().shape({
  //     query: string().required(),
  //     matchCase: boolean().default(true),
  //     regex: boolean().default(false),
  //   }),
  // }),
})
  .concat(timeRangeSchema)
  .concat(filterSchema);

const aggregationschema = object({
  // field is required when stat is not COUNT
  field: string().when('stat', (values, schema, options) => {
    if (values[0] !== 'COUNT') return schema.required();
    return schema;
  }),
  stat: string().required().oneOf(Object.keys(aggregateFunctions)),
  label: string(),
  type: string().required().lowercase().oneOf(Object.values(dataTypes)),
});

const metricAggregationschema = object({
  stat: string().when('metricType', ([metricType]: any[], schema: any) => {
    if ([INSTRUMENT.HISTOGRAM, INSTRUMENT.EXP_HISTOGRAM].includes(metricType)) {
      return schema.test(
        'test-histogram-stat',
        'Invalid histogram stat',
        (value) => {
          return value
            .split(',')
            .every((val) => Object.keys(aggregateFunctions).includes(val));
        },
      );
    }
    return schema.required().oneOf(Object.values(aggregateFunctions));
  }),
  label: string(),
  metricType: string().oneOf(Object.values(INSTRUMENT)),
  metric: string().required(),
});

export const aggregateQuerySchema = object({
  aggregation: aggregationschema,
}).concat(commonAggregateQuerySchema);

export const metricsAggregateQuerySchema = object({
  aggregation: metricAggregationschema,
}).concat(commonAggregateQuerySchema);

export const multiAggregateQuerySchema = object({
  aggregations: array(aggregationschema),
}).concat(commonAggregateQuerySchema);

export const metricsMultiAggregateQuerySchema = object({
  aggregations: array(metricAggregationschema),
}).concat(commonAggregateQuerySchema);

export const rumAggregateQuerySchema = object({
  aggregation: aggregationschema,
  rumSessionId,
}).concat(commonAggregateQuerySchema);

export const rumMultiAggregateQuerySchema = object({
  aggregations: array(aggregationschema),
  rumSessionId,
}).concat(commonAggregateQuerySchema);