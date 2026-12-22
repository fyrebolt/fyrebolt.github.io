import { useCallback, useEffect, useState } from 'react';
import { clearToken, loadToken, probeAgent, saveToken } from './agent';

/**
 * Whether the local agent is there, and the passphrase for talking to it.
 *
 * Held once and passed down rather than looked up wherever it's wanted, because
 * two separate parts of the panel now depend on it — the buttons that start and
 * stop a pull, and the "Last attempt" line that only the agent can answer. Held
 * separately, unlocking in one place would leave the other blank until a
 * reload: a token another component saved to localStorage re-renders nobody.
 */
export interface AgentSession {
  /** null while the probe is in flight; false on every machine but the one. */
  available: boolean | null;
  token: string | null;
  /** Accept a passphrase that has already been checked against the agent. */
  remember: (token: string) => void;
  /** Throw away a passphrase the agent has since rejected. */
  forget: () => void;
}

/**
 * Asking after the agent means a request to this very computer, which browsers
 * put a permission prompt in front of. So nobody is asked unless `wanted`: they
 * have gone to where its controls are, or have used it here before.
 */
export function useAgentSession(wanted: boolean): AgentSession {
  const [available, setAvailable] = useState<boolean | null>(null);
  const [token, setToken] = useState<string | null>(() => loadToken());
  const ask = wanted || token !== null;

  useEffect(() => {
    if (!ask) return;
    let stop = false;
    probeAgent().then((ok) => {
      if (!stop) setAvailable(ok);
    });
    return () => {
      stop = true;
    };
  }, [ask]);

  const remember = useCallback((value: string) => {
    saveToken(value);
    setToken(value);
  }, []);

  const forget = useCallback(() => {
    clearToken();
    setToken(null);
  }, []);

  return { available, token, remember, forget };
}
