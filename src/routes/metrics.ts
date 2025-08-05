import expressRouter from 'express';
import {
  valuesController,
  keysController,
} from '../controllers/metricsController';
import aclMiddleWare from '../middlewares/acl';

const router = expressRouter.Router();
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
