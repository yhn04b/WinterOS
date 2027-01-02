import { useCallback, useEffect, useState } from 'react';
import { getHealth } from './api/client';
import type { HealthResponse } from './api/types';
import { Layout } from './components/Layout';
import type { AppRoute } from './components/Layout';
import { DashboardPage } from './pages/DashboardPage';
import { DataManagementPage } from './pages/DataManagementPage';
import { FocusPage } from './pages/FocusPage';
import { KnowledgeTreePage } from './pages/KnowledgeTreePage';
import { PapersPage } from './pages/PapersPage';
import { PlanReviewPage } from './pages/PlanReviewPage';
import { StudyLogsPage } from './pages/StudyLogsPage';
import { TasksPage } from './pages/TasksPage';

interface RouteLocation {
  route: AppRoute;
  domain: string;
  node: string;
  task: string;
  paper: string;
}

const ROUTE_PATHS: Record<AppRoute, string> = {
  dashboard: '/',
  tree: '/tree',
  papers: '/papers',
  focus: '/focus',
  plan: '/plan',
  tasks: '/tasks',
  logs: '/logs',
  data: '/data',
};

function parseLocation(): RouteLocation {
  const path = window.location.pathname;
  const search = new URLSearchParams(window.location.search);
  let route: AppRoute = 'dashboard';
  if (path.startsWith('/tree')) route = 'tree';
  else if (path.startsWith('/papers')) route = 'papers';
  else if (path.startsWith('/focus')) route = 'focus';
  else if (path.startsWith('/plan')) route = 'plan';
  else if (path.startsWith('/tasks')) route = 'tasks';
  else if (path.startsWith('/logs')) route = 'logs';
  else if (path.startsWith('/data')) route = 'data';

  return {
    route,
    domain: search.get('domain') ?? '',
    task: search.get("task") ?? "",
    node: search.get('node') ?? '',
    paper: search.get('paper') ?? '',
  };
}

export function App() {
  const [locationState, setLocationState] = useState<RouteLocation>(() =>
    parseLocation(),
  );
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = useState(false);

  const refreshHealth = useCallback(() => {
    getHealth()
      .then((res) => {
        setHealth(res);
        setHealthError(false);
      })
      .catch(() => {
        setHealthError(true);
      });
  }, []);

  useEffect(() => {
    refreshHealth();
  }, [refreshHealth]);

  useEffect(() => {
    const onPopState = () => {
      setLocationState(parseLocation());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback(
    (route: AppRoute, params?: Record<string, string | undefined>) => {
      const basePath = ROUTE_PATHS[route];
      const search = new URLSearchParams();
      if (params) {
        Object.entries(params).forEach(([k, v]) => {
          if (v) search.set(k, v);
        });
      }
      const qs = search.toString();
      const nextUrl = qs ? `${basePath}?${qs}` : basePath;
      if (window.location.pathname + window.location.search !== nextUrl) {
        window.history.pushState({}, '', nextUrl);
      }
      setLocationState({
        route,
        domain: params?.domain ?? '',
        task: params?.task ?? "",
        node: params?.node ?? '',
        paper: params?.paper ?? '',
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [],
  );

  return (
    <Layout
      currentRoute={locationState.route}
      onNavigate={navigate}
      health={health}
      healthError={healthError}
    >
      {locationState.route === 'dashboard' && (
        <DashboardPage onNavigate={navigate} onRefreshHealth={refreshHealth} />
      )}
      {locationState.route === 'tree' && (
        <KnowledgeTreePage
          initialDomain={locationState.domain}
          initialNodeId={locationState.node}
          onNavigate={navigate}
          onRefreshHealth={refreshHealth}
        />
      )}
      {locationState.route === 'papers' && (
        <PapersPage
          initialNodeId={locationState.node}
          initialPaperId={locationState.paper}
          onNavigate={navigate}
        />
      )}
      {locationState.route === 'focus' && (
        <FocusPage initialTask={locationState.task} onNavigate={navigate} onRefreshHealth={refreshHealth} />
      )}
      {locationState.route === 'plan' && (
        <PlanReviewPage onNavigate={navigate} />
      )}
      {locationState.route === 'tasks' && (
        <TasksPage initialTask={locationState.task} onNavigate={navigate} onRefreshHealth={refreshHealth} />
      )}
      {locationState.route === 'logs' && <StudyLogsPage onNavigate={navigate} />}
      {locationState.route === 'data' && (
        <DataManagementPage onRefreshHealth={refreshHealth} />
      )}
    </Layout>
  );
}

export default App;
