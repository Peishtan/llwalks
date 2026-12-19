import { cleanup, render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Auth from '@/pages/Auth';

const mocks = vi.hoisted(() => ({
  state: { user: null as null | { id: string }, loading: false },
  signIn: vi.fn(),
  signUp: vi.fn(),
  error: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ ...mocks.state, signIn: mocks.signIn, signUp: mocks.signUp }),
}));
vi.mock('sonner', () => ({ toast: { error: mocks.error, success: vi.fn() } }));

function LoginRoutes() {
  return (
    <MemoryRouter initialEntries={['/auth']}>
      <Routes>
        <Route path="/auth" element={<Auth />} />
        <Route path="/" element={<h1>Main Path</h1>} />
        <Route path="*" element={<h1>Missing page</h1>} />
      </Routes>
    </MemoryRouter>
  );
}

afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  mocks.state = { user: null, loading: false };
  mocks.signIn.mockResolvedValue({ error: null });
});

describe('login destination', () => {
  it('opens the main Path for an already authenticated user', async () => {
    mocks.state.user = { id: 'test-user' };
    render(<LoginRoutes />);
    expect(await screen.findByRole('heading', { name: 'Main Path' })).toBeInTheDocument();
  });

  it('opens the main Path when login completes', async () => {
    mocks.signIn.mockImplementation(async () => {
      mocks.state.user = { id: 'test-user' };
      return { error: null };
    });
    render(<LoginRoutes />);
    fireEvent.change(screen.getByPlaceholderText('Email'), { target: { value: 'tester@example.com' } });
    fireEvent.change(screen.getByPlaceholderText('Password'), { target: { value: 'test-password' } });
    fireEvent.click(screen.getByRole('button', { name: /^Log In$/ }));
    expect(await screen.findByRole('heading', { name: 'Main Path' })).toBeInTheDocument();
  });

  it('keeps a guest on the login page', () => {
    render(<LoginRoutes />);
    expect(screen.getByRole('button', { name: /^Log In$/ })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Main Path' })).not.toBeInTheDocument();
  });

  it('waits for auth loading to finish before redirecting', async () => {
    mocks.state = { user: { id: 'test-user' }, loading: true };
    const view = render(<LoginRoutes />);
    expect(screen.getByRole('button', { name: /^Log In$/ })).toBeInTheDocument();
    mocks.state.loading = false;
    view.rerender(<LoginRoutes />);
    expect(await screen.findByRole('heading', { name: 'Main Path' })).toBeInTheDocument();
  });

  it('keeps inputs and the login page after a failed login', async () => {
    mocks.signIn.mockResolvedValue({ error: new Error('Login failed') });
    render(<LoginRoutes />);
    fireEvent.change(screen.getByPlaceholderText('Email'), { target: { value: 'tester@example.com' } });
    fireEvent.change(screen.getByPlaceholderText('Password'), { target: { value: 'test-password' } });
    fireEvent.click(screen.getByRole('button', { name: /^Log In$/ }));
    await waitFor(() => expect(mocks.error).toHaveBeenCalledWith('Login failed'));
    expect(screen.getByPlaceholderText('Email')).toHaveValue('tester@example.com');
    expect(screen.getByPlaceholderText('Password')).toHaveValue('test-password');
    expect(screen.getByRole('button', { name: /^Log In$/ })).toBeInTheDocument();
  });
});