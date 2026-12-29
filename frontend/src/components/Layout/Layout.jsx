import { Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/auth';
import { useFabContext } from '../../contexts/fab';
import { Button, Fab, Screen, TopBar } from '../../ui-kit';

// Icons are SVG paths in a 24 x 24 box.
const groups = [
  {
    label: 'Dashboard',
    icon: 'M4 4h7v7H4zM15 4h5v4h-5zM15 12h5v8h-5zM4 15h7v5H4z',
    links: [{ to: '/', label: 'Dashboard' }],
  },
  {
    label: 'Food',
    icon: 'M7 11v9M4 4v4a3 3 0 0 0 6 0V4M7 4v7M17 20v-7h-3c0-5 1-8 3-9z',
    links: [
      { to: '/meals', label: 'Meals' },
      { to: '/products', label: 'Products' },
      { to: '/dishes', label: 'Dishes' },
    ],
  },
  {
    label: 'Training',
    icon: 'M3 10v4M7 7v10M17 7v10M21 10v4M7 12h10',
    links: [
      { to: '/trainings', label: 'Trainings' },
      { to: '/exercises', label: 'Exercises' },
    ],
  },
  {
    label: 'Progress',
    icon: 'M4 4v16h16M8 15l4-5 3 3 5-7',
    links: [
      { to: '/metrics', label: 'Metrics' },
      { to: '/goals', label: 'Goals' },
    ],
  },
  {
    label: 'Profile',
    icon: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20c1-3 4-5 8-5s7 2 8 5',
    links: [{ to: '/profile', label: 'Profile' }],
  },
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
        groups={groups}
        actions={
          <Button variant="ghost" size="sm" onClick={handleLogout}>
            Log out
          </Button>
        }
      />

      {/* Extra bottom space on phones and with the + button, so they never cover the last items. */}
      <main className={`mx-auto max-w-6xl px-4 pt-8 pb-28 sm:px-8 ${fabOnClick ? '' : 'md:pb-8'}`}>
        <Outlet />
      </main>

      {/* Pages register their main "add" action through the FAB context. */}
      {fabOnClick && <Fab label="Add new item" onClick={fabOnClick} />}
    </Screen>
  );
}
