import { TABLES } from '@km/common';
import {
  queryLogs,
  getLogsForTrace as getLogs,
} from '../services/logs.service';
import { getKeys } from '../services/keys.service';
import { getValues } from '../services/values.service';
import { errorMessage } from '../constants';
import { logsSearchSchema } from '../validators/logs';

export const searchLogs = async (req, res) => {
  try {
    await logsSearchSchema.validate(req.body);
    const result = await queryLogs(req.body);
    res.send(result);
  } catch (e) {
    req.log.error(e);
    res.status(400).json({ message: errorMessage });
  }
};

export const keysController = async (req, res) => {
  try {
    const keys = await getKeys(TABLES.LOGS, req.query);
    return res.json(keys);
  } catch (e) {
    req.log.error(e);
    res.status(400).json({ message: errorMessage });
  }
};

export const valuesController = async (req, res) => {
  try {
    const values = await getValues(TABLES.LOGS, req.body);
    return res.json(values);
  } catch (e) {
    req.log.error(e);
    res.status(400).json({ message: errorMessage });
  }
};

export const getLogsForTrace = async (req, res) => {
  const { traceId } = req.params;
  const resp = await getLogs(traceId, req.query);
  return res.json(resp);
};
