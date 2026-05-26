import { AsyncLocalStorage } from 'async_hooks';

export interface RequestContextData {
  requestId: string;
  userId?: string;
  currentUser?: {
    userId: string;
    orgId: string | null;
    roleCode: string;
  };
}

const asyncLocalStorage = new AsyncLocalStorage<RequestContextData>();

export class RequestContext {
  static getStore(): RequestContextData | undefined {
    return asyncLocalStorage.getStore();
  }

  static getRequestId(): string | undefined {
    return asyncLocalStorage.getStore()?.requestId;
  }

  static getUserId(): string | undefined {
    return asyncLocalStorage.getStore()?.userId;
  }

  static getCurrentUser(): RequestContextData['currentUser'] | undefined {
    return asyncLocalStorage.getStore()?.currentUser;
  }

  static setCurrentUser(user: RequestContextData['currentUser']): void {
    const store = asyncLocalStorage.getStore();
    if (store) {
      store.currentUser = user;
      store.userId = user?.userId;
    }
  }

  static run<T>(data: RequestContextData, fn: () => T): T {
    return asyncLocalStorage.run(data, fn);
  }
}
