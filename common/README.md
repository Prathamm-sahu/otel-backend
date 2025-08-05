# @km/common

A shared library package that provides common utilities, clients, and constants used across the KloudMate OpenTelemetry backend services.

## Features

### Database Clients

#### Clickhouse Client
```typescript
import { client as clickhouseClient, CHFloat64, CHString, CHBool } from '@km/common';

// Use the pre-configured client
await clickhouseClient.query({
    query: 'SELECT * FROM your_table',
    format: 'JSONEachRow'
});

// Available data type constants
CHFloat64  // Float64
CHString   // String
CHBool     // Bool
```

#### GraphQL Client
```typescript
import { graphQLClient, gql } from '@km/common';

// Use the pre-configured client
const query = gql`
    query YourQuery {
        // your query here
    }
`;
await graphQLClient.request(query);
```

### Request Context Management

The package provides an async context management system using AsyncLocalStorage:

```typescript
import { 
    useContext, 
    setContextValue, 
    geContextValue, 
    endContext 
} from '@km/common';

// Set a context value
setContextValue('key', 'value');

// Get a context value
const value = geContextValue('key');

// Use context with state management
const [value, setValue] = useContext('key', initialValue);

// Clean up context
endContext();
```

### Table Schema Constants

The package exports common table schemas and column names:

```typescript
import { commonColumns, TABLES } from '@km/common';

// Available tables
TABLES.METRICS
TABLES.TRACES
TABLES.LOGS
// etc.

// Common column names
commonColumns.workspaceId
commonColumns.serviceName
commonColumns.timestamp
// etc.
```

### Utility Functions

```typescript
import { uniqueId } from '@km/common';

// Generate a unique ID
const id = uniqueId(); // Returns UUID without hyphens
```

## Installation

Since this package is part of a Lerna monorepo, install dependencies at the root of the repository:

```bash

# If you only want to build this package
lerna run build --scope=@km/common
```

### Environment Variables

The following environment variables are required for the clients:

```
# Clickhouse Configuration
CLICKHOUSE_HOST=<clickhouse_host>
CLICKHOUSE_USER=<username>
CLICKHOUSE_PASSWORD=<password>

# GraphQL Configuration
GRAPHQL_ENDPOINT=<graphql_endpoint>
GRAPHQL_SECRET=<admin_secret>
```

## Project Structure

```
src/
├── constants/     # Shared constants and table schemas
├── lib/          # Core functionality and clients
└── index.ts      # Main export file
```

## Dependencies

Key dependencies include:
- `@clickhouse/client` - Clickhouse database client
- `graphql-request` - GraphQL client
- `graphql` - GraphQL core library

For a complete list of dependencies, see `package.json`.
