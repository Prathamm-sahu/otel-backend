import { gql } from '@km/common';

export const QUERY_USER_ORG_ROLES = gql`
  query getUserOrgRole($orgId: String!, $userId: String!) {
    row: organization_users_by_pk(organization_id: $orgId, user_id: $userId) {
      organization_id
      user_id
      role
    }
  }
`;

export const QUERY_USER_ACL = gql`
  query getAcl($userId: String!) {
    acl: v_user_acl_v2(
      where: { user_id: { _eq: $userId }, ws_role: { _is_null: false } }
    ) {
      org_id
      org_role
      workspace_id
      ws_role
    }
  }
`;
