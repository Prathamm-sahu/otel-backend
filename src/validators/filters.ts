import { object, string, array, mixed } from 'yup';
import { dataTypes, operatorMap } from '../constants';

export const filterSchema = object({
  filters: array(
    object({
      field: string().required(),
      operator: string()
        .required()
        .oneOf(
          operatorMap.comparison.concat(Object.values(operatorMap.membership)),
        ),
      type: string().required().lowercase().oneOf(Object.values(dataTypes)),
      value: mixed().when('operator', (operator, schema) => {
        const op = operator[0];
        if (
          [
            operatorMap.membership.EXISTS,
            operatorMap.membership.NOT_EXISTS,
          ].includes(op)
        )
          return schema;
        return schema.required();
      }),
    }),
  ),
});
