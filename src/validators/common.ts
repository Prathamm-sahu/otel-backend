import { object, string, number, date, array } from 'yup';
import { dataTypes, orderMap } from '../constants';

export const identifierSchema = object({
  workspaceId: string().required(),
});

export const timeRangeSchema = object({
  from: number(),
  to: number(),
});

export const columnsSchema = array(
  object({
    field: string().required(),
    type: string().required().lowercase().oneOf(Object.values(dataTypes)),
  }),
);

export const orderBySchema = array(
  object({
    field: string().required(),
    type: string().required().lowercase().oneOf(Object.values(dataTypes)),
    order: string().required().oneOf(Object.values(orderMap)),
  }),
);