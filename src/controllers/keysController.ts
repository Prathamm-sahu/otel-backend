import { getKeys } from '../services/keys.service';
import { errorMessage } from '../constants';
import { TABLES } from '@km/common';
import { getMetricKeys } from '../utils/metrics';

export const keysController = async (req, res) => {
  const { dataset } = req.params;
  try {
    const isMetricDs = dataset === TABLES.METRICS;
    if (isMetricDs) {
      const keys = await getMetricKeys(req.query);
      return res.json(keys);
    }
    const keys = await getKeys(dataset, req.query);
    return res.json(keys);
  } catch (e) {
    req.log.error(e);
    res.status(400).json({ message: errorMessage });
  }
};
