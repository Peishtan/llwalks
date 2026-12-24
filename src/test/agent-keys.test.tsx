import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AgentKeys from '@/pages/AgentKeys';
const mocks = vi.hoisted(() => ({ user: { id: 'owner' } as { id: string } | null, invoke: vi.fn(), error: vi.fn() }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: mocks.user, loading: false }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { functions: { invoke: mocks.invoke } } }));
vi.mock('sonner', () => ({ toast: { error: mocks.error, success: vi.fn() } }));
function Page() { return <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}><MemoryRouter><AgentKeys /></MemoryRouter></QueryClientProvider>; }
afterEach(cleanup);
beforeEach(() => { vi.clearAllMocks(); mocks.user = { id: 'owner' }; mocks.invoke.mockImplementation(async (_path, options) => options?.method === 'GET' ? { data: { keys: [] }, error: null } : { data: { id: 'key-id', key: 'test-secret' }, error: null }); });
describe('agent key access', () => {
  it('does not read or create keys for guests', () => {
    mocks.user = null; render(<Page />);
    expect(screen.queryByRole('button', { name: 'Create key' })).not.toBeInTheDocument();
    expect(mocks.invoke).not.toHaveBeenCalled();
  });
  it('rejects an empty name before sending and dismisses the full key after saving', async () => {
    render(<Page />);
    expect(screen.getByRole('button', { name: 'Create key' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Key name'), { target: { value: '  ' } });
    expect(screen.getByRole('button', { name: 'Create key' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Key name'), { target: { value: ' Home agent ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create key' }));
    expect(await screen.findByTestId('new-agent-key')).toHaveTextContent('test-secret');
    expect(mocks.invoke).toHaveBeenCalledWith('agent-api/keys', { body: { name: 'Home agent' } });
    expect(screen.getByRole('button', { name: 'Create key' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'I saved my key' }));
    expect(screen.queryByTestId('new-agent-key')).not.toBeInTheDocument();
  });
  it('preserves the name and shows feedback when creation fails', async () => {
    mocks.invoke.mockImplementation(async (_path, options) => options?.method === 'GET' ? { data: { keys: [] } } : { error: new Error('Network failure') });
    render(<Page />);
    fireEvent.change(screen.getByLabelText('Key name'), { target: { value: 'Home agent' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create key' }));
    await waitFor(() => expect(mocks.error).toHaveBeenCalledWith('Could not create key. Please try again.'));
    expect(screen.getByLabelText('Key name')).toHaveValue('Home agent');
    expect(screen.queryByTestId('new-agent-key')).not.toBeInTheDocument();
  });
  it('requires confirmation before revocation and sends only the selected key id', async () => {
    mocks.invoke.mockResolvedValue({ data: { keys: [{ id: 'key-id', name: 'Home agent', prefix: 'llw_test', revoked_at: null }] }, error: null });
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    render(<Page />);
    const revoke = await screen.findByRole('button', { name: 'Revoke Home agent' });
    fireEvent.click(revoke);
    expect(mocks.invoke).not.toHaveBeenCalledWith('agent-api/keys/key-id', { method: 'DELETE' });
    confirm.mockReturnValue(true); fireEvent.click(revoke);
    await waitFor(() => expect(mocks.invoke).toHaveBeenCalledWith('agent-api/keys/key-id', { method: 'DELETE' }));
    confirm.mockRestore();
  });
});
