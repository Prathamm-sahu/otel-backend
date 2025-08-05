import { GraphQLClient } from 'graphql-request';

export const client = new GraphQLClient(
  `${process.env.GRAPHQL_ENDPOINT}v1/graphql`,
  {
    headers: {
      'x-hasura-admin-secret': process.env.GRAPHQL_SECRET,
    },
  },
);
