import { TABLES } from '@km/common';
import { getKeys } from '../services/keys.service';
import { getValues } from '../services/values.service';
import { errorMessage } from '../constants';

export const keysController = async (req, res) => {
  try {
    const keys = await getKeys(TABLES.METRICS, req.query);
    return res.json(keys);
  } catch (e) {
    req.log.error(e);
    res.status(400).json({ message: errorMessage });
  }
};

export const valuesController = async (req, res) => {
  try {
    const values = await getValues(TABLES.METRICS, req.body);
    return res.json(values);
  } catch (e) {
    req.log.error(e);
    res.status(400).json({ message: errorMessage });
  }
};
