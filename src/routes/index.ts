import expressRouter from 'express';
import metrics from './metrics';
import traces from './traces';
import logs from './logs';
import aggregate from './aggregate';
import multiAggregate from './multiAggregate';
import query from './query';
import keys from './keys';
import values from './values';
import alarm from './alarm';
import rum from './rum';

const router = expressRouter.Router();
router.use('/agg/multi', multiAggregate);
router.use('/agg', aggregate);
router.use('/metrics', metrics);
router.use('/traces', traces);
router.use('/logs', logs);
router.use('/queries', query);
router.use('/keys', keys);
router.use('/values', values);
router.use('/alarms', alarm);
router.use('/rum', rum);

export default router;
