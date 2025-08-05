import expressRouter from 'express';
import {
  valuesController,
  keysController,
  getTraceController,
  searchTracesController,
} from '../controllers/tracesController';
import { getLogsForTrace } from '../controllers/logsController';
import aclMiddleWare from '../middlewares/acl';

const router = expressRouter.Router();
router.post(
  '/search',
  aclMiddleWare({ workspaceIdPath: 'body.workspaceId' }),
  searchTracesController,
);

router.get(
  '/keys',
  aclMiddleWare({ workspaceIdPath: 'query.workspaceId' }),
  keysController,
);

router.post(
  '/values',
  aclMiddleWare({ workspaceIdPath: 'body.workspaceId' }),
  valuesController,
);

router.get(
  '/:traceId',
  aclMiddleWare({ workspaceIdPath: 'query.workspaceId' }),
  getTraceController,
);
router.get(
  '/:traceId/logs',
  aclMiddleWare({ workspaceIdPath: 'query.workspaceId' }),
  getLogsForTrace,
);

export default router;
