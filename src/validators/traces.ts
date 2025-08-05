import { object, string, number, date, array, InferType } from 'yup';
import {
  columnsSchema,
  identifierSchema,
  orderBySchema,
  timeRangeSchema,
} from './common';
import { dataTypes } from '../constants';

export const traceQuerySchema = object({
  filters: array(
    object({
      field: string().required(),
      operator: string().required(),
      type: string().required().oneOf(Object.values(dataTypes)),
    }),
  ),
  columns: columnsSchema,
  orderBy: orderBySchema,
  limit: number().default(20).max(100),
  offset: number().default(0),
  page: number().default(1),
})
  .concat(identifierSchema)
  .concat(timeRangeSchema);

export const valuesQuerySchema = object({
  key: string().required(),
  type: string().required().oneOf(Object.values(dataTypes)),
})
  .concat(identifierSchema)
  .concat(timeRangeSchema);
