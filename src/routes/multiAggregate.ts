import expressRouter from 'express';
import { multiAggregateController } from '../controllers/aggregationController';
import aclMiddleWare from '../middlewares/acl';

const router = expressRouter.Router();
router.post(
  '/:entity',
  aclMiddleWare({ workspaceIdPath: 'body.workspaceId' }),
  multiAggregateController,
);

export default router;
