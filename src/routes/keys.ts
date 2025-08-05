import expressRouter from 'express';
import { keysController } from '../controllers/keysController';
import aclMiddleWare from '../middlewares/acl';

const router = expressRouter.Router();
router.get(
  '/:dataset',
  aclMiddleWare({ workspaceIdPath: 'query.workspaceId' }),
  keysController,
);

export default router;
