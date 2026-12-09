import { vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import App from './App';

vi.mock('./components/Navigation', () => ({ default: () => <div>globe navigation</div> }));

const renderAt = (path) => {
  window.history.pushState({}, '', path);
  return render(<App />);
};

const siteMenu = () => {
  const toggle = screen.getByRole('button', { name: 'Site menu' });
  const menu = document.getElementById(toggle.getAttribute('aria-controls'));
  return { toggle, menu };
};

test.each([
  ['/about', 'About Me'],
  ['/projects', 'My Projects'],
  ['/resume', 'My Resume'],
  ['/contact', 'Contact Me'],
])('%s renders its section heading', (path, heading) => {
  renderAt(path);
  expect(screen.getByRole('heading', { level: 2, name: heading })).toBeInTheDocument();
});

test('inner pages render the menu with links to every section', () => {
  renderAt('/about');
  fireEvent.click(siteMenu().toggle);
  const nav = screen.getByRole('navigation', { name: 'Site' });
  for (const name of ['Home', 'About', 'Projects', 'Goals', 'Resume', 'Contact', 'Trading']) {
    expect(within(nav).getByRole('link', { name })).toBeInTheDocument();
  }
  for (const [name, href] of [
    ['GitHub', 'https://github.com/Lactoseandtolerance'],
    ['LinkedIn', 'https://www.linkedin.com/in/angel-nivar-a00740275/'],
  ]) {
    const link = within(nav).getByRole('link', { name });
    expect(link).toHaveAttribute('href', href);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  }
});

test('inner-page menu toggle is named, reports its state, and keeps closed links out of reach', () => {
  renderAt('/about');
  const { toggle, menu } = siteMenu();

  expect(toggle).toHaveAttribute('aria-expanded', 'false');
  expect(menu).toHaveAttribute('inert');
  expect(within(menu).getByRole('link', { name: 'About' }).closest('[inert]')).toBe(menu);

  fireEvent.click(toggle);

  expect(toggle).toHaveAttribute('aria-expanded', 'true');
  expect(menu).not.toHaveAttribute('inert');
  expect(menu).toBe(screen.getByRole('navigation', { name: 'Site' }));
});

test('the menu is on the home page too', () => {
  renderAt('/');
  const { toggle, menu } = siteMenu();
  fireEvent.click(toggle);
  expect(within(menu).getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
});

test('opening moves focus into the menu, and Escape closes it and returns focus to the toggle', () => {
  renderAt('/projects');
  const { toggle, menu } = siteMenu();

  fireEvent.click(toggle);
  expect(menu.contains(document.activeElement)).toBe(true);

  fireEvent.keyDown(document.activeElement, { key: 'Escape' });

  expect(toggle).toHaveAttribute('aria-expanded', 'false');
  expect(menu).toHaveAttribute('inert');
  expect(toggle).toHaveFocus();
});

test('the current page is marked with aria-current and no other page is', () => {
  renderAt('/resume');
  const { toggle, menu } = siteMenu();
  fireEvent.click(toggle);

  expect(within(menu).getByRole('link', { name: 'Resume' })).toHaveAttribute('aria-current', 'page');
  for (const name of ['Home', 'About', 'Projects', 'Contact']) {
    expect(within(menu).getByRole('link', { name })).not.toHaveAttribute('aria-current');
  }
});

test('a page with sections shows section links, linked by hash, on its second ring', () => {
  vi.useFakeTimers();
  renderAt('/resume');
  const { toggle, menu } = siteMenu();
  fireEvent.click(toggle);
  expect(within(menu).queryByRole('list', { name: 'About sections' })).not.toBeInTheDocument();

  fireEvent.pointerEnter(within(menu).getByRole('link', { name: 'About' }), { pointerType: 'mouse' });
  act(() => vi.advanceTimersByTime(200));
  vi.useRealTimers();

  const sections = within(menu).getByRole('list', { name: 'About sections' });
  expect(within(sections).getByRole('link', { name: 'Story' })).toHaveAttribute('href', '/about#story');
  expect(within(sections).getByRole('link', { name: 'Skills' })).toHaveAttribute('href', '/about#skills');
  expect(within(sections).getByRole('link', { name: 'Education' })).toHaveAttribute('href', '/about#education');
});

test('pages without sections raise no second ring', () => {
  renderAt('/about');
  const { toggle, menu } = siteMenu();
  fireEvent.click(toggle);
  fireEvent.focus(within(menu).getByRole('link', { name: 'Goals' }));
  expect(within(menu).queryByRole('list', { name: /sections/ })).not.toBeInTheDocument();
});

test('every project card is a section target on the projects ring', () => {
  renderAt('/projects');
  const { toggle, menu } = siteMenu();
  fireEvent.click(toggle);
  const links = within(within(menu).getByRole('list', { name: 'Projects sections' })).getAllByRole('link');
  expect(links.length).toBeGreaterThan(0);
  for (const link of links) {
    const id = link.getAttribute('href').split('#')[1];
    expect(document.getElementById(id)).toBeInTheDocument();
  }
});

test('selecting a section link closes the menu and scrolls its target into view', () => {
  vi.useFakeTimers();
  const scrollIntoView = vi.fn();
  Element.prototype.scrollIntoView = scrollIntoView;
  try {
    renderAt('/about');
    const { toggle, menu } = siteMenu();
    fireEvent.click(toggle);
    fireEvent.click(within(menu).getByRole('link', { name: 'Skills' }));
    act(() => vi.runOnlyPendingTimers());

    expect(window.location.hash).toBe('#skills');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(scrollIntoView).toHaveBeenCalled();
    expect(scrollIntoView.mock.contexts[0]).toBe(document.getElementById('skills'));
  } finally {
    delete Element.prototype.scrollIntoView;
    vi.useRealTimers();
  }
});

test('on touch, the first tap on a page orb raises its sections and the second opens the page', () => {
  renderAt('/resume');
  const { toggle, menu } = siteMenu();
  fireEvent.click(toggle);
  const projects = within(menu).getByRole('link', { name: 'Projects' });

  fireEvent.pointerDown(projects, { pointerType: 'touch' });
  fireEvent.click(projects, { detail: 1 });

  expect(window.location.pathname).toBe('/resume');
  expect(toggle).toHaveAttribute('aria-expanded', 'true');
  expect(within(menu).getByRole('list', { name: 'Projects sections' })).toBeInTheDocument();

  fireEvent.pointerDown(projects, { pointerType: 'touch' });
  fireEvent.click(projects, { detail: 1 });

  expect(window.location.pathname).toBe('/projects');
  expect(toggle).toHaveAttribute('aria-expanded', 'false');
});

test('keyboard activation of a page link navigates at once, even after a touch preview was armed', () => {
  renderAt('/resume');
  const { toggle, menu } = siteMenu();
  fireEvent.click(toggle);
  const about = within(menu).getByRole('link', { name: 'About' });

  fireEvent.pointerDown(about, { pointerType: 'touch' });
  fireEvent.click(about, { detail: 0 });

  expect(window.location.pathname).toBe('/about');
});

test('a mouse click on a page orb navigates at once', () => {
  renderAt('/resume');
  const { toggle, menu } = siteMenu();
  fireEvent.click(toggle);
  const projects = within(menu).getByRole('link', { name: 'Projects' });

  fireEvent.pointerDown(projects, { pointerType: 'mouse' });
  fireEvent.click(projects, { detail: 1 });

  expect(window.location.pathname).toBe('/projects');
});

test('hovering the toggle opens the wheel without taking focus, and leaving it closes again', () => {
  vi.useFakeTimers();
  try {
    renderAt('/about');
    const { toggle, menu } = siteMenu();

    fireEvent.pointerEnter(toggle, { pointerType: 'mouse' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    act(() => vi.advanceTimersByTime(200));

    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(menu).not.toHaveAttribute('inert');
    expect(menu.contains(document.activeElement)).toBe(false);

    fireEvent.pointerLeave(toggle, { pointerType: 'mouse' });
    fireEvent.pointerMove(document.body, { pointerType: 'mouse', clientX: 1000, clientY: 10 });
    act(() => vi.advanceTimersByTime(400));

    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(menu).toHaveAttribute('inert');
  } finally {
    vi.useRealTimers();
  }
});

test('clicking the toggle after a hover-open keeps the wheel open when the pointer leaves', () => {
  vi.useFakeTimers();
  try {
    renderAt('/about');
    const { toggle } = siteMenu();

    fireEvent.pointerEnter(toggle, { pointerType: 'mouse' });
    act(() => vi.advanceTimersByTime(200));
    fireEvent.click(toggle);
    fireEvent.pointerMove(document.body, { pointerType: 'mouse', clientX: 1000, clientY: 10 });
    act(() => vi.advanceTimersByTime(400));

    expect(toggle).toHaveAttribute('aria-expanded', 'true');
  } finally {
    vi.useRealTimers();
  }
});

test('a pointer that only passes over the toggle does not open the wheel', () => {
  vi.useFakeTimers();
  try {
    renderAt('/about');
    const { toggle } = siteMenu();
    fireEvent.pointerEnter(toggle, { pointerType: 'mouse' });
    fireEvent.pointerLeave(toggle, { pointerType: 'mouse' });
    act(() => vi.advanceTimersByTime(400));
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
  } finally {
    vi.useRealTimers();
  }
});
