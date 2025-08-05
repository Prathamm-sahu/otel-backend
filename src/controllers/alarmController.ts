import {
  queriesAndExpressionsEval,
  conditionEval,
  toTableData,
} from '../services/alarms/eval';
import { errorMessage } from '../constants';

export const testQueryController = async (req, res) => {
  try {
    const result = await queriesAndExpressionsEval(req.body);
    return res.status(200).json({ result });
  } catch (e) {
    req.log.error(e);
    res.status(400).json({ message: errorMessage });
  }
};

export const previewAlarmController = async (req, res) => {
  try {
    const result = await conditionEval(req.body);
    const out = toTableData(result);
    return res.status(200).json(out);
  } catch (e) {
    req.log.error(e);
    res.status(400).json({ message: errorMessage });
  }
};

export const evalAlarmController = async (req, res) => {
  try {
    const payload = req.body;
    const result = await conditionEval(payload.alarm, payload.time);
    return res.status(200).json(result);
  } catch (e) {
    req.log.error(e);
    res.status(400).json({ message: errorMessage });
  }
};