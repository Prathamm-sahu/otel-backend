import { TABLES } from '@km/common';
import { getKeys } from '../services/keys.service';
import { getValues } from '../services/values.service';
import { getSpansForTrace, queryTraces } from '../services/traces.service';
import { runAggregation } from '../services/aggregation.service';
import { traceQuerySchema } from '../validators/traces';
import { aggregateQuerySchema } from '../validators/aggregate';
import { errorMessage } from '../constants';

export const keysController = async (req, res) => {
  try {
    const keys = await getKeys(TABLES.TRACES, req.query);
    return res.json(keys);
  } catch (e) {
    req.log.error(e);
    res.status(400).json({ message: errorMessage });
  }
};

export const valuesController = async (req, res) => {
  try {
    const values = await getValues(TABLES.TRACES, req.body);
    return res.json(values);
  } catch (e) {
    req.log.error(e);
    res.status(400).json({ message: errorMessage });
  }
};

export const getTraceController = async (req, res) => {
  try {
    const { traceId } = req.params;
    const spans = await getSpansForTrace(traceId, req.query);
    return res.json({
      spans,
      traceId,
    });
  } catch (e) {
    req.log.error(e);
    res.status(400).json({ message: errorMessage });
  }
};

export const searchTracesController = async (req, res) => {
  try {
    const params = await traceQuerySchema.validate(req.body);
    const result = await queryTraces(params, req.query);
    return res.json(result);
  } catch (e) {
    req.log.error(e);
    res.status(400).json({ message: errorMessage });
  }
};

export const aggregateController = async (req, res) => {
  try {
    const params = await aggregateQuerySchema.validate(req.body);
    const result = await runAggregation(TABLES.TRACES, params);
    res.json(result);
  } catch (e) {
    req.log.error(e);
    res.status(400).json({ message: errorMessage });
  }
};
