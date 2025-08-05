import { useContext } from '@km/common';
import { graphQLClient } from '@km/common';
import get from 'lodash/get';
import { QUERY_USER_ORG_ROLES, QUERY_USER_ACL } from '../gql-queries';
import { RequestContextValue } from './context';

const USER_ROLES = {
  OWNER: 'owner',
  ADMIN: 'admin',
  USER: 'user',
};

async function getUserOrgRole(userId: string, orgId: string) {
  const orgUser: any = await graphQLClient.request(QUERY_USER_ORG_ROLES, {
    orgId,
    userId,
  });
  if (orgUser) {
    return orgUser.role;
  }
  return false;
}

async function checkUserHasWorkspaceAccess(
  userId: string,
  workspaceId: string,
  roles?: string[],
) {
  const { acl: acls }: any = await graphQLClient.request(QUERY_USER_ACL, {
    userId,
  });
  const wsACL = acls.find((acl) => acl.workspace_id === workspaceId);
  if (wsACL) {
    if (roles) {
      const hasAccess = roles.includes(wsACL.ws_role);
      if (hasAccess) {
        return wsACL;
      }
      return false;
    }
    return wsACL;
  }
  return false;
}

const aclMiddleWare =
  ({
    workspaceIdPath,
    orgIdPath,
    roles,
    isOwner,
    isKM,
  }: {
    workspaceIdPath?: string;
    orgIdPath?: string;
    roles?: string[];
    isOwner?: boolean;
    isKM?: boolean;
  }) =>
  async (req, res, next) => {
    try {
      if (req.isAdmin) {
        return next();
      }
      if (isKM && req.isAdmin) {
        return next();
      }
      const [session] = useContext<RequestContextValue['session']>('session');

      if (orgIdPath) {
        const orgId = get(req, orgIdPath);
        if (!orgId) {
          throw new Error('Organization id is required');
        }
        const orgUserRole = await getUserOrgRole(session.user_id, orgId);
        if (!orgUserRole) {
          throw new Error('You do not have access to this org');
        }
        if (isOwner && orgUserRole !== USER_ROLES.OWNER) {
          throw new Error(
            'Only owner of this organization can make this request.',
          );
        }
      }

      if (workspaceIdPath) {
        const wsId = get(req, workspaceIdPath);
        if (!wsId) {
          throw new Error('Workspace ID is required');
        }
        const acl = await checkUserHasWorkspaceAccess(
          session.user_id,
          wsId,
          roles,
        );
        if (!acl) {
          throw new Error('You do not have access to this workspace');
        }
      }
      next();
    } catch (error) {
      return res.status(403).json({ message: error.message });
    }
  };

export default aclMiddleWare;