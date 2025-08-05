import expressRouter from 'express';
import {
  searchLogs,
  keysController,
  valuesController,
} from '../controllers/logsController';
import aclMiddleWare from '../middlewares/acl';

const router = expressRouter.Router();
router.post(
  '/search',
  aclMiddleWare({ workspaceIdPath: 'body.workspaceId' }),
  searchLogs,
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

export default router;
