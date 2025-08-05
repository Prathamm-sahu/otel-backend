import moment from 'moment';
import { CHString, CHFloat64, CHBool, uniqueId } from '@km/common';
import { dataTypes, operatorMap } from '../constants';

/**
 * A clickhouse query builder that uses a fluent interface to build queries.
 * Example
 * const builder = new ClickHouseQueryBuilder();
 *
 * const query = builder
 *   .select(['date', 'SUM(value) AS total_value'])
 *   .from('your_table')
 *   .where([{ column: 'column1', operator: '=', value: 100 }])
 *   .groupBy(['date'])
 *   .aggregate('SUM', 'value', 'total_value')
 *   .interval('1 HOUR')
 *   .build();
 */

const COL_TYPE_CH_TYPE_MAP = {
  [dataTypes.ROOT]: 'Identifier',
  [dataTypes.NUMBER]: CHFloat64,
  [dataTypes.STRING]: CHString,
  [dataTypes.BOOL]: CHBool,
};

const VALUE_TYPE_CH_TYPE_MAP = {
  string: CHString,
  number: CHString,
  boolean: CHBool,
};

function getValueCHType(value) {
  if (Array.isArray(value)) {
    return `Array(${getValueCHType(value[0])})`;
  }
  if (value?.column) {
    return 'Identifier';
  }
  return VALUE_TYPE_CH_TYPE_MAP[typeof value] || String;
}

export type Select = {
  field?: string; // user supplied string. Needs to be parameterized.
  column: string; // When no 'field' is provided otherwise any additional operation on 'field'. Should reference 'field' with _field. For eg: arrayJoin(_field)
  type?: string;
  alias?: string;
  keyField?: string; // key array field
  valueField?: string; // value array field
  fieldType?: string;
};

export type Where = {
  column: Select;
  operator: string;
  value: any;
  type?: string;
  nested?: Where[];
};

class ClickFluent {
  id: string;
  table: string;
  query: string;
  selects: string[];
  conditions: any[];
  groupByColumns: any[];
  orderByColumns: any[];
  havingConditions: any[];
  limitValue: number;
  queryParams: Record<string, string> = {};
  conditionCount: number;
  offsetValue: number;

  constructor() {
    this.id = uniqueId();
    this.table = '';
    this.query = '';
    this.selects = [];
    this.conditions = [];
    this.groupByColumns = [];
    this.orderByColumns = [];
    this.havingConditions = [];
    this.limitValue = 0;
    this.offsetValue = 0;
    this.conditionCount = 0;
  }

  select(columns?: Select[]) {
    this.addSelects(columns);
    return this;
  }

  addSelects(columns?: Select[]) {
    const paramPrefix = `${this.id}_select`;
    if (Array.isArray(columns) && columns.length > 0) {
      const formattedColumns = columns.map(
        ({ field, column, type, alias }, idx) => {
          const index = this.selects.length + idx;
          const col = this.getCol(
            field,
            column,
            type,
            `${paramPrefix}_${index}`,
          );
          if (alias) {
            return `${col} AS ${alias}`;
          }
          return col;
        },
      );
      this.selects = this.selects.concat(formattedColumns);
    } else {
      this.selects = this.selects.concat(['*']);
    }
    return this;
  }

  from(table) {
    this.table = table;
    return this;
  }

  where(conditions: Where[], join = 'AND') {
    this.addConditions(conditions, 'AND', join);
    return this;
  }

  andWhere(conditions: Where[], join = 'AND') {
    this.addConditions(conditions, 'AND', join);
    return this;
  }

  orWhere(conditions: Where[], join = 'AND') {
    this.addConditions(conditions, 'OR', join);
    return this;
  }
  _parameterize = (paramKey, value, type) => {
    if (type === 'fn') return value;
    return value instanceof ClickFluent
      ? ClickFluent.formatValue(value, type)
      : this.parameterize(
          `${paramKey}_value_${this.conditionCount}`,
          ClickFluent.formatValue(value, type),
          getValueCHType(value),
        );
  };

  _buildConditionString = (
    { column, field, type: colType, keyField }: Select,
    type,
    operator,
    value,
    paramPrefix,
  ) => {
    const col = this.getCol(
      field,
      column,
      colType,
      `${paramPrefix}_key_${this.conditionCount}`,
    );

    if (operator === 'CONTAINS') {
      return this.contains(col, value);
    } else if (operator === 'NOT_CONTAINS') {
      return this.notContains(col, value);
    } else if (operator === 'STARTS_WITH') {
      return this.startsWith(col, value);
    } else if (
      [operatorMap.membership.IN, operatorMap.membership.NOT_IN].includes(
        operator,
      )
    ) {
      if (value) {
        const valArr =
          typeof value === 'string'
            ? value.split(',').map((v) => v.trim())
            : value;
        return `${col} ${
          operator === operatorMap.membership.IN ? 'IN' : 'NOT IN'
        } ${this._parameterize(paramPrefix, valArr, type)}`;
      }
    } else if (operator === operatorMap.membership.EXISTS) {
      return this.exists(column, keyField, field, colType);
    } else if (operator === operatorMap.membership.NOT_EXISTS) {
      return this.notExists(column, keyField, field, colType);
    } else {
      return `${col} ${operator} ${this._parameterize(
        paramPrefix,
        value,
        type,
      )}`;
    }
  };

  addConditions(
    conditions: Where[] | Where,
    conditionsJoin,
    subQueryJoin,
    clause?,
  ) {
    const havingClause = clause === 'HAVING';
    const paramPrefix = havingClause ? `${this.id}_having` : `${this.id}_where`;

    if (Array.isArray(conditions)) {
      const formattedConditions = [];
      conditions.forEach((condition) => {
        const {
          column: { column, field, type: colType },
          operator,
          value,
          type,
        } = condition;

        const condString = this._buildConditionString(
          condition.column,
          type,
          operator,
          value,
          paramPrefix,
        );
        formattedConditions.push(condString);
        this.conditionCount++;
      });
      let subQuery = `${formattedConditions.join(` ${conditionsJoin} `)}`;
      if (formattedConditions.length > 1) {
        subQuery = `(${subQuery})`;
      }
      if (this.conditions.length > 0) {
        subQuery = `${subQueryJoin} ${subQuery}`;
      }
      if (havingClause) {
        this.havingConditions.push(subQuery);
      } else {
        this.conditions.push(subQuery);
      }
    } else {
      const { column, operator, type, value, nested } = conditions;
      const formattedConditions = [];
      const condString = this._buildConditionString(
        column,
        type,
        operator,
        value,
        paramPrefix,
      );
      formattedConditions.push(condString);
      this.conditionCount++;
      if (nested) {
        const subQuery = this.formatNestedConditions(nested, paramPrefix);
        formattedConditions.push(subQuery);
        const finalQuery = formattedConditions.join(` ${subQueryJoin} `);
        this.conditions.push(`AND (${finalQuery})`);
      } else {
        if (this.conditions.length > 0) {
          formattedConditions.unshift(`${subQueryJoin} `);
        }
        this.conditions.push(formattedConditions.join(` ${conditionsJoin} `));
      }
    }
  }

  formatNestedConditions(conditions: Where[], prefix) {
    const formattedConditions = conditions.map((condition) => {
      const { column, operator, type, value } = condition;
      const subQ = this._buildConditionString(
        column,
        type,
        operator,
        value,
        prefix,
      );
      this.conditionCount++;
      return subQ;
    });
    return `(${formattedConditions.join(` AND `)})`;
  }

  groupBy(columns) {
    this.groupByColumns = this.groupByColumns.concat(columns);
    return this;
  }

  addGroupByAndSelect(select: Select) {
    const { field, column, type, alias } = select;
    const index = this.selects.length;
    const col = this.getCol(field, column, type, `${this.id}_select_${index}`);
    if (alias) {
      this.selects = this.selects.concat(`${col} AS ${alias}`);
    } else {
      this.selects = this.selects.concat(col);
    }
    this.groupByColumns.push(alias || col);
  }

  orderBy(columns) {
    const orderByCols = columns.map((col, idx) => {
      if (typeof col === 'string') {
        return col;
      }
      const { field, column, type, order } = col;
      const parameterized = this.getCol(
        field,
        column,
        type,
        `${this.id}_order_by_${idx}`,
      );
      return `${parameterized} ${order}`;
    });
    this.orderByColumns = this.orderByColumns.concat(orderByCols);
    return this;
  }

  limit(limit) {
    this.limitValue = parseInt(limit);
    return this;
  }

  offset(offset) {
    this.offsetValue = parseInt(offset);
    return this;
  }

  aggregate(func, column, alias) {
    this.query = this.query.replace(
      '*',
      `${func.toUpperCase()}(${column}) AS ${alias}`,
    );
    return this;
  }

  interval(interval) {
    this.query += `SAMPLE {interval ${interval}} `;
    return this;
  }

  having(conditions: Where[]) {
    this.addConditions(conditions, '', '', 'HAVING');
    return this;
  }

  // TODO: Add support for other operators
  contains(column, value) {
    return `${column} ILIKE ${this.parameterize(
      `${this.id}_contains_${this.conditionCount}`,
      `%${value}%`,
      CHString,
    )}`;
  }

  exists(col, keyField, field, type) {
    if (!keyField) {
      // table column
      return `${col} IS NOT NULL`;
    }
    return `has(${keyField}, '${field}')`;
  }

  notExists(col, keyField, field, type) {
    if (!keyField) {
      // table column
      return `${col} = ''`;
    }
    return `indexOf(${keyField}, '${field}') == 0`;
  }

  notContains(column, value) {
    return `${column} NOT ILIKE ${this.parameterize(
      `${this.id}_not_contains_${this.conditionCount}`,
      `%${value}%`,
      CHString,
    )}`;
  }

  startsWith(column, value) {
    return `${column} ILIKE ${this.parameterize(
      `${this.id}_startsWith_${this.conditionCount}`,
      `${value}%`,
      CHString,
    )}`;
  }

  build() {
    let query = this.query.trim();
    if (this.selects.length > 0) {
      query += `SELECT ${this.selects.join(', ')}`;
    } else {
      query += 'SELECT *';
    }

    query += ` FROM ${this.table}`;

    if (this.conditions.length > 0) {
      query += ` WHERE ${this.conditions.join(' ')}`;
    }

    if (this.groupByColumns.length > 0) {
      query += ` GROUP BY ${this.groupByColumns.join(', ')}`;
    }

    if (this.havingConditions.length > 0) {
      query += ` HAVING ${this.havingConditions.join(' ')}`;
    }

    if (this.orderByColumns.length > 0) {
      query += ` ORDER BY ${this.orderByColumns.join(', ')} `;
    }

    if (this.limitValue) {
      query += ` LIMIT ${this.limitValue}`;
    }

    if (this.offsetValue) {
      query += ` OFFSET ${this.offsetValue}`;
    }

    return query;
  }

  static formatValue(value, type) {
    if (type === 'bool') {
      return value === 'true';
    }
    if (typeof value === 'string') {
      return `${value}`;
    } else if (value instanceof ClickFluent) {
      return `(${value.build()})`;
    } else if (value?.column) {
      return value.column;
    }
    return value;
  }

  getCol(field: string, column: string, type: string, paramKey: string) {
    if (!field) {
      return column;
    }
    const parameterizedCol = this.parameterize(
      paramKey,
      field,
      COL_TYPE_CH_TYPE_MAP[type],
    );
    return column
      ? column.replace('_field', parameterizedCol)
      : parameterizedCol;
  }

  parameterize(paramKey: string, paramValue: any, chType?: string) {
    this.queryParams[paramKey] = paramValue;
    return `{${paramKey} :${chType || 'Identifier'}}`;
  }

  addQueryParams(queryParams) {
    this.queryParams = { ...this.queryParams, ...queryParams };
    return this;
  }

  getQueryParams() {
    return this.queryParams;
  }

  static toDateString(ms) {
    return moment.utc(ms).format('YYYY-MM-DD HH:mm:ss');
  }

  static parse(query, params) {
    Object.keys(params).forEach((key) => {
      const value = params[key];
      const regex = new RegExp(`{${key}[^}]*}`, 'g');
      let val = value;
      if (typeof val === 'string') {
        val = `'${val}'`;
      }
      query = query.replace(regex, val);
    });
    return query;
  }
}

export default ClickFluent;
