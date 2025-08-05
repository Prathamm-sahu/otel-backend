import expressRouter from 'express';
import { aggregateController } from '../controllers/aggregationController';
import aclMiddleWare from '../middlewares/acl';

const router = expressRouter.Router();
router.post(
  '/:entity',
  aclMiddleWare({ workspaceIdPath: 'body.workspaceId' }),
  aggregateController,
);

export default router;
