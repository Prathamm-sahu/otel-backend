import { TABLES } from '@km/common';
import { runAggregation } from '../services/aggregation.service';
import {
  aggregateQuerySchema,
  metricsAggregateQuerySchema,
  multiAggregateQuerySchema,
  metricsMultiAggregateQuerySchema,
  rumAggregateQuerySchema,
  rumMultiAggregateQuerySchema,
} from '../validators/aggregate';
import { errorMessage } from '../constants';

export const aggregateController = async (req, res) => {
  const { entity } = req.params;
  try {
    if (req.isAdmin) {
      const result = await runAggregation(entity, req.body);
      return res.json(result);
    }
    if (entity === TABLES.METRICS) {
      await metricsAggregateQuerySchema.validate(req.body);
    } else if (entity.startsWith('rum')) {
      await rumAggregateQuerySchema.validate(req.body);
    } else {
      await aggregateQuerySchema.validate(req.body);
    }
    const result = await runAggregation(entity, req.body);
    res.json(result);
  } catch (e) {
    req.log.error(e);
    res.status(400).json({ message: errorMessage });
  }
};

export const multiAggregateController = async (req, res) => {
  const { entity } = req.params;
  try {
    if (req.isAdmin) {
      const result = await runAggregation(entity, req.body);
      return res.json(result);
    }
    if (entity === TABLES.METRICS) {
      await metricsMultiAggregateQuerySchema.validate(req.body);
    } else if (entity.startsWith('rum')) {
      await rumMultiAggregateQuerySchema.validate(req.body);
    } else {
      await multiAggregateQuerySchema.validate(req.body);
    }
    const result = await runAggregation(entity, req.body);
    res.json(result);
  } catch (e) {
    req.log.error(e);
    res.status(400).json({ message: errorMessage });
  }
};
