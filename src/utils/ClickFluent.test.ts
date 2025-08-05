import ClickFluent from './ClickFluent';

jest.mock('crypto', function () {
  return {
    randomUUID: jest.fn().mockImplementation(() => `testID`),
  };
});

describe('ClickFluent', () => {
  it('should generate a simple query', () => {
    const query = new ClickFluent()
      .select([{ column: '*' }])
      .from('traces')
      .where([{ column: { column: 'traceId' }, operator: '=', value: '123' }])
      .groupBy(['traceId'])
      .orderBy(['traceId DESC'])
      .limit(10);

    expect(query.build()).toEqual(
      `SELECT * FROM traces WHERE (traceId = {testID_where_value_0 :String}) GROUP BY traceId ORDER BY traceId DESC  LIMIT 10`,
    );
    expect(query.getQueryParams()).toEqual({ testID_where_value_0: '123' });
  });
  it('where', () => {
    const query = new ClickFluent()
      .select([{ column: '*' }])
      .from('traces')
      .where([
        { column: { column: 'traceId' }, operator: '=', value: '123' },
        { column: { column: 'traceId' }, operator: '=', value: '456' },
      ])
      .groupBy(['traceId'])
      .orderBy(['traceId DESC'])
      .limit(10);

    expect(query.build()).toEqual(
      `SELECT * FROM traces WHERE (traceId = {testID_where_value_0 :String} AND traceId = {testID_where_value_1 :String}) GROUP BY traceId ORDER BY traceId DESC  LIMIT 10`,
    );
    expect(query.getQueryParams()).toEqual({
      testID_where_value_0: '123',
      testID_where_value_1: '456',
    });
  });

  it('andWhere', () => {
    const query = new ClickFluent()
      .select([{ column: '*' }])
      .from('traces')
      .where([
        { column: { column: 'traceId' }, operator: '=', value: '123' },
        { column: { column: 'traceId' }, operator: '=', value: '456' },
      ])
      .andWhere([
        { column: { column: 'traceId' }, operator: '=', value: '111' },
      ])
      .orderBy(['traceId DESC'])
      .limit(10);
    expect(query.build()).toEqual(
      `SELECT * FROM traces WHERE (traceId = {testID_where_value_0 :String} AND traceId = {testID_where_value_1 :String}) AND (traceId = {testID_where_value_2 :String}) ORDER BY traceId DESC  LIMIT 10`,
    );
    expect(query.getQueryParams()).toEqual({
      testID_where_value_0: '123',
      testID_where_value_1: '456',
      testID_where_value_2: '111',
    });
  });
  it('orWhere', () => {
    const query = new ClickFluent()
      .select([{ column: '*' }])
      .from('traces')
      .where([{ column: { column: 'traceId' }, operator: '=', value: '123' }])
      .orWhere([{ column: { column: 'traceId' }, operator: '=', value: '456' }])
      .orderBy(['traceId DESC'])
      .limit(10);
    expect(query.build()).toEqual(
      `SELECT * FROM traces WHERE (traceId = {testID_where_value_0 :String}) OR (traceId = {testID_where_value_1 :String}) ORDER BY traceId DESC  LIMIT 10`,
    );
    expect(query.getQueryParams()).toEqual({
      testID_where_value_0: '123',
      testID_where_value_1: '456',
    });
  });
  it('should generate a simple query with aggregate', () => {
    const query = new ClickFluent()
      .select()
      .from('traces')
      .where([{ column: { column: 'traceId' }, operator: '=', value: '123' }])
      .groupBy(['traceId'])
      .orderBy(['traceId DESC'])
      .limit(10)
      .aggregate('COUNT', 'traceId', 'count');

    expect(query.build()).toEqual(
      `SELECT COUNT(traceId) AS count FROM traces WHERE (traceId = '123') GROUP BY traceId ORDER BY traceId DESC LIMIT 10`,
    );
    expect(query.getQueryParams()).toEqual({
      testID_where_value_0: '123',
      testID_where_value_1: '456',
    });
  });
  it('should generate aggregate with interval', () => {
    const query = new ClickFluent()
      .select([
        {
          column: 'toStartOfInterval(timestamp, INTERVAL 1 HOUR) AS hour_start',
        },
        { column: 'COUNT(*)', alias: 'count' },
      ])
      .from('traces')
      .where([
        { column: { column: 'status' }, operator: '=', value: 'success' },
      ])
      .groupBy(['hour_start'])
      .orderBy(['hour_start desc']);

    expect(query.build()).toEqual(
      `SELECT toStartOfInterval(timestamp, INTERVAL 1 HOUR) AS hour_start, COUNT(*) AS count FROM traces WHERE (status = {testID_where_value_0 :String}) GROUP BY hour_start ORDER BY hour_start desc `,
    );
    expect(query.getQueryParams()).toEqual({
      testID_where_value_0: 'success',
    });
  });
  it('where condition containing array', () => {
    const query = new ClickFluent()
      .select([{ column: '*' }])
      .from('traces')
      .where([
        { column: { column: 'status' }, operator: 'IN', value: [200, 300] },
      ])
      .groupBy(['hour_start'])
      .orderBy(['hour_start desc']);

    expect(query.build()).toEqual(
      `SELECT * FROM traces WHERE (status IN {testID_where_value_0 :Array(Float64)}) GROUP BY hour_start ORDER BY hour_start desc `,
    );
    expect(query.getQueryParams()).toEqual({
      testID_where_value_0: '(200,300)',
    });
  });

  it('having', () => {
    const query = new ClickFluent()
      .select([{ column: '*' }])
      .from('traces')
      .where([
        { column: { column: 'status' }, operator: 'IN', value: [200, 300] },
      ])
      .having([{ column: { column: 'count' }, operator: '!=', value: '0' }])
      .groupBy(['hour_start'])
      .orderBy(['hour_start desc']);

    expect(query.build()).toEqual(
      `SELECT * FROM traces WHERE (status IN {testID_where_value_0 :Array(Float64)}) GROUP BY hour_start HAVING  (count != {testID_having_value_1 :String}) ORDER BY hour_start desc `,
    );
    expect(query.getQueryParams()).toEqual({
      testID_having_value_1: '0',
      testID_where_value_0: '(200,300)',
    });
  });
});
