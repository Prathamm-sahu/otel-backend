# @km/api-server

A Express.js-based API server for handling telemetry data including metrics, traces, logs, and RUM (Real User Monitoring) data.

Primarily use Clickhouse to query data. It also expose alarm eval api for alarm service to evaluate alarm from alarm evaluation service.

## API Endpoints

The server exposes the following main endpoints under `/api/v1`:

- `/metrics` - Metrics data management
- `/traces` - Distributed tracing data
- `/logs` - Log data management
- `/agg` - Data aggregation
- `/agg/multi` - Multi-dimensional aggregation
- `/queries` - Query execution
- `/keys` - Key management
- `/values` - Value retrieval
- `/alarms` - Query nodes evaluation and alarm evaluation engine
- `/rum` - Real User Monitoring data

### Environment Variables
create .env file from .env.example

## Project Structure

```
src/
├── controllers/    # Request handlers
├── middlewares/    # Express middlewares
├── routes/        # API route definitions
├── services/      # Business logic
├── validators/    # Request validation schemas
└── index.ts       # Application entry point
```


