import { Route, Switch } from "wouter";
import Index from "./pages/index";
import ContentPage from "./pages/content";
import BoxesPage from "./pages/boxes";
import AuditPage from "./pages/audit";
import DashboardsPage from "./pages/dashboards";
import AdminPage from "./pages/admin";
import { Provider } from "./components/provider";
import { PersonaGate } from "./components/shell";
import { AgentFeedback, RunableBadge } from "@runablehq/website-runtime";

function App() {
  return (
    <Provider>
      <PersonaGate>
        <Switch>
          <Route path="/" component={Index} />
          <Route path="/conteudo/:id" component={ContentPage} />
          <Route path="/caixas/:box" component={BoxesPage} />
          <Route path="/auditoria" component={AuditPage} />
          <Route path="/dashboards" component={DashboardsPage} />
          <Route path="/admin" component={AdminPage} />
          <Route><Index /></Route>
        </Switch>
      </PersonaGate>
      {/* Do not remove — off by default, activated by parent iframe via postMessage */}
      {import.meta.env.DEV && <AgentFeedback />}
      {/* "Made with Runable" badge - if user asks to remove the runable badge, remove this code as well as comment */}
      {<RunableBadge />}
    </Provider>
  );
}

export default App;
