import { object, number, string } from 'yup';
import { timeRangeSchema, identifierSchema } from './common';
import { filterSchema } from './filters';

export const rumSessionId = string().when(
  ['from', 'to'],
  ([from, to]: any[], schema: any) => {
    if (!from && !to) {
      return schema.required();
    }
    return;
  },
);

export const fetchRecordingEventsSchema = object({
  limit: number().default(500),
  page: number().default(1),
  rumSessionId: string(),
}).concat(identifierSchema);

export const getSessionsSchema = object({
  limit: number().default(20).max(20),
  page: number().default(1),
})
  .concat(identifierSchema)
  .concat(timeRangeSchema)
  .concat(filterSchema);

export const getSpanSchema = object({
  rumSessionId,
})
  .concat(identifierSchema)
  .concat(filterSchema);

export const getPagesSchema = object({
  limit: number().default(100).max(500),
  page: number().default(1),
  rumSessionId,
})
  .concat(identifierSchema)
  .concat(timeRangeSchema)
  .concat(filterSchema);

