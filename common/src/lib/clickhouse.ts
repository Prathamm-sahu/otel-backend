import { createClient } from '@clickhouse/client';

export const client = createClient({
  url: process.env.CLICKHOUSE_HOST,
  username: process.env.CLICKHOUSE_USER,
  password: process.env.CLICKHOUSE_PASSWORD,
  keep_alive: { enabled: true },
});

export const CHFloat64 = 'Float64';
export const CHString = 'String';
export const CHBool = 'Bool';
