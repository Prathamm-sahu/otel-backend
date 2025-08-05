import expressRouter from 'express';
import { testQueryController, previewAlarmController, evalAlarmController } from '../controllers/alarmController';
import aclMiddleWare from '../middlewares/acl';

const router = expressRouter.Router();
router.post(
  '/test',
  aclMiddleWare({ workspaceIdPath: 'body.workspace_id' }),
  testQueryController,
);
router.post(
  '/preview',
  aclMiddleWare({ workspaceIdPath: 'body.workspace_id' }),
  previewAlarmController,
);
router.post('/eval', aclMiddleWare({ isKM: true }), evalAlarmController);

export default router;
