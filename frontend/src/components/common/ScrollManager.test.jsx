import { useEffect, useState } from 'react';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { beforeEach, expect, test, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import ScrollManager from './ScrollManager';

const LOAD_MS = 150;
let navigate;

/** A page that is short until its data has loaded. */
function SlowPage() {
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setLoaded(true), LOAD_MS);
    return () => clearTimeout(t);
  }, []);
  return <div data-testid={loaded ? 'loaded' : 'loading'} style={{ height: loaded ? 3000 : 100 }} />;
}

function Navigation() {
  const go = useNavigate();
  useEffect(() => { navigate = go; }, [go]);
  return null;
}

const loaded = () => vi.waitFor(() => expect(document.querySelector('[data-testid="loaded"]')).not.toBeNull());
const nextFrames = () => new Promise((done) => { setTimeout(done, 100); });

async function open(to, options) {
  navigate(to, options);
  await nextFrames();
  await loaded();
  await nextFrames();
}

async function scrollDown(y) {
  window.scrollTo(0, y);
  await nextFrames(); // the scroll event comes with the next frame
  expect(window.scrollY).toBe(y);
}

beforeEach(async () => {
  await render(
    <MemoryRouter initialEntries={['/a']}>
      <ScrollManager />
      <Navigation />
      <Routes>
        <Route path="/a" element={<SlowPage key="a" />} />
        <Route path="/b" element={<SlowPage key="b" />} />
        <Route path="/tall" element={<div style={{ height: 3000 }} />} />
      </Routes>
    </MemoryRouter>,
  );
  await loaded();
  await scrollDown(700);
});

test('a page opened from a link starts at its top', async () => {
  // A tall page, because a short one would be at its top anyway.
  navigate('/tall');
  await nextFrames();

  expect(window.scrollY).toBe(0);
});

test('Back and Forward return to the earlier position after the data has loaded', async () => {
  await open('/b');
  await scrollDown(400);

  await open(-1);
  expect(window.scrollY).toBe(700);
  await open(1);
  expect(window.scrollY).toBe(400);
});

test('scrolling yourself stops the return to the earlier position', async () => {
  await open('/b');

  navigate(-1);
  await vi.waitFor(() => expect(document.querySelector('[data-testid="loading"]')).not.toBeNull());
  window.dispatchEvent(new WheelEvent('wheel'));
  await loaded();
  await nextFrames();

  expect(window.scrollY).toBeLessThan(700);
});

test('replacing the address of the same page does not move it', async () => {
  await open('/a', { replace: true, state: null });

  expect(window.scrollY).toBe(700);
});
