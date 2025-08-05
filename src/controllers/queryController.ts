import { executeQueriesAndExpressions } from '../services/alarms/eval';
import { errorMessage } from '../constants';

export const queryController = async (req, res) => {
  try {
    const { params, workspace_id } = req.body;
    const result = await executeQueriesAndExpressions(
      {
        alarm_condition: '',
        evaluation_periods: 0,
        name: '',
        tags: [],
        alarm_params: params,
        workspace_id,
      },
      new Date(),
    );

    return res.status(200).json(result);
  } catch (e) {
    req.log.error(e);
    res.status(400).json({ message: errorMessage });
  }
};
