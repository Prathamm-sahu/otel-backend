require('dotenv').config();
import express from 'express';
import cors from 'cors';
import compression from 'compression';
import pino from 'pino-http';
import { errorHandler } from './middlewares/errorHandler';
import authMiddleware from './middlewares/jwt-auth';
import { startRequestContext, endRequestContext } from './middlewares/context';
import routes from './routes';

const PORT = parseInt(process.env.PORT);

const app = express();
app.use(startRequestContext());
app.use(compression());
app.use(cors({
    maxAge: 86400,
}));
app.use(express.json());
app.use(
  pino({
    level: 'warn',
    transport: {
      target: 'pino-pretty',
    },
  }),
);

app.get('/', (req, res) => res.send('OK')); //health check
app.use('/api/v1', authMiddleware, routes);

app.use(errorHandler);

app.use(endRequestContext());

app.listen(PORT, () => {
  console.info(`HTTP server listening on port ${PORT}`);
});
