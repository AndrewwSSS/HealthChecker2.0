import { Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/auth';
import { useFabContext } from '../../contexts/fab';
import { Button, Fab, Screen, TopBar } from '../../ui-kit';

const links = [
  { to: '/', label: 'Dashboard' },
  { to: '/meals', label: 'Meals' },
  { to: '/products', label: 'Products' },
  { to: '/dishes', label: 'Dishes' },
  { to: '/trainings', label: 'Trainings' },
  { to: '/exercises', label: 'Exercises' },
  { to: '/metrics', label: 'Metrics' },
  { to: '/goals', label: 'Goals' },
  { to: '/profile', label: 'Profile' },
];

export default function Layout() {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const { onClick: fabOnClick } = useFabContext();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <Screen>
      <TopBar
        brand="HealthChecker"
        links={links}
        actions={
          <Button variant="ghost" size="sm" onClick={handleLogout}>
            Log out
          </Button>
        }
      />

      {/* Extra bottom space when the + button is shown, so it never covers the last items. */}
      <main className={`mx-auto max-w-6xl px-4 pt-8 sm:px-8 ${fabOnClick ? 'pb-28' : 'pb-8'}`}>
        <Outlet />
      </main>

      {/* Pages register their main "add" action through the FAB context. */}
      {fabOnClick && <Fab label="Add new item" onClick={fabOnClick} />}
    </Screen>
  );
}
