import expressRouter from 'express';
import { queryController } from '../controllers/queryController';
import aclMiddleWare from '../middlewares/acl';

const router = expressRouter.Router();
router.post(
  '/run',
  aclMiddleWare({ workspaceIdPath: 'body.workspace_id' }),
  queryController,
);

export default router;
