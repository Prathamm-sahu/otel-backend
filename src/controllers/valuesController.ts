import { getValues } from '../services/values.service';
import { errorMessage } from '../constants';
import { TABLES } from '@km/common';
import { getMetricValues } from '../utils/metrics';

export const valuesController = async (req, res) => {
  const { dataset } = req.params;
  try {
    const isMetricDs = dataset === TABLES.METRICS;
    if (isMetricDs) {
      const values = await getMetricValues(req.body);
      return res.json(values);
    }

    const values = await getValues(dataset, req.body);
    return res.json(values);
  } catch (e) {
    req.log.error(e);
    res.status(400).json({ message: errorMessage });
  }
};
