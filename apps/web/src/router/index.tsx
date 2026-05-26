import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import routeConfig from './routes';
import type { RouteConfig } from './routes';
import type { RouteObject } from 'react-router-dom';

function toRouteObject(config: RouteConfig): RouteObject {
  if (config.index) {
    return { index: true, element: config.element };
  }
  return {
    path: config.path,
    element: config.element,
    children: config.children?.map(toRouteObject),
  };
}

const router = createBrowserRouter(routeConfig.map(toRouteObject));

export default function AppRouter() {
  return <RouterProvider router={router} />;
}
