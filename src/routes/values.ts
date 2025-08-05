import expressRouter from 'express';
import { valuesController } from '../controllers/valuesController';
import aclMiddleWare from '../middlewares/acl';

const router = expressRouter.Router();
router.post(
  '/:dataset',
  aclMiddleWare({ workspaceIdPath: 'body.workspaceId' }),
  valuesController,
);

export default router;
