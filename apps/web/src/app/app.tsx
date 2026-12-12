import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { routes } from './routes';
import { ThemeSync } from './theme/theme-sync';

const router = createBrowserRouter(routes);

export function App() {
  return (
    <>
      {/* Outside the routes, so every page is themed, /login included. */}
      <ThemeSync />
      <RouterProvider router={router} />
    </>
  );
}
