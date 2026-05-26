export interface Organization {
  id: string;
  name: string;
  code: string;
}

export interface Role {
  id: string;
  code: string;
  name: string;
}

export interface Permission {
  id: string;
  code: string;
  name: string;
  module: string;
  type: string;
}

export interface UserProfile {
  id: string;
  username: string;
  realName: string;
  phone: string;
  email: string;
  avatar: string;
  status: string;
  orgId: string | null;
  organization: Organization | null;
  roles: Role[];
  permissions: Permission[];
  lastLoginAt: string;
}

export interface LoginResult {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
}

export interface RouteMeta {
  title?: string;
  icon?: React.ReactNode;
  permission?: string;
  hideInMenu?: boolean;
}
