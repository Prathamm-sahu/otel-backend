import { object, number, string, array } from 'yup';
import {
  timeRangeSchema,
  identifierSchema,
  columnsSchema,
  orderBySchema,
} from './common';
import { filterSchema } from './filters';

export const logsSearchSchema = object({
  limit: number().default(20).max(1000),
  page: number().default(1),
  query: string(),
  columns: columnsSchema,
  orderBy: orderBySchema,
})
  .concat(timeRangeSchema)
  .concat(identifierSchema)
  .concat(filterSchema);
