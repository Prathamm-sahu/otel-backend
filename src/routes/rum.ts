import expressRouter from 'express';
import {
  fetchRecordingEvents,
  fetchPages,
  fetchSpans,
  listSessions,
} from '../controllers/rumController';
import aclMiddleWare from '../middlewares/acl';

const router = expressRouter.Router();

router.post(
  '/sessions',
  aclMiddleWare({ workspaceIdPath: 'body.workspaceId' }),
  listSessions,
);

router.post(
  '/session-recordings',
  aclMiddleWare({ workspaceIdPath: 'body.workspaceId' }),
  fetchRecordingEvents,
);

router.post(
  '/traces',
  aclMiddleWare({ workspaceIdPath: 'body.workspaceId' }),
  fetchSpans,
);

router.post(
  '/pages',
  aclMiddleWare({ workspaceIdPath: 'body.workspaceId' }),
  fetchPages,
);

export default router;
