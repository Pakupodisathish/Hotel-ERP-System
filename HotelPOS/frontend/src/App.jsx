// App.jsx — auth-gated router. Not logged in → Login. Logged in → only your own surface.
import Login from './pages/Login';
import Waiter from './pages/Waiter';
import KDS from './pages/KDS';
import Cashier from './pages/Cashier';
import Manager from './pages/Manager';
import { getUser, ROLE_HOME } from './lib/auth';

const SURFACE = { waiter: Waiter, chef: KDS, cashier: Cashier, manager: Manager };

function App() {
  const user = getUser();
  if (!user) return <Login />; // must sign in first

  // Each role gets exactly one surface; redirect anything else to their home.
  const home = ROLE_HOME[user.role];
  if (!window.location.pathname.startsWith(home)) {
    window.location.replace(home);
    return null;
  }

  const Surface = SURFACE[user.role];
  return <Surface />;
}

export default App;
