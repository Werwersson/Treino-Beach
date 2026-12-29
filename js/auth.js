// Módulo de autenticação com Supabase (login, cadastro, recuperação de senha e sessão)

import { getSupabaseClient, isSupabaseConfigured } from './sync.js';
import { translateAuthError } from './utils.js';

let currentUser = null;
let intentionalSignOut = false;
let authSubscription = null;

export function getCurrentUser() {
  return currentUser;
}

export async function initAuth({ onAuthChange, onSessionExpired, onPasswordRecovery } = {}) {
  if (!isSupabaseConfigured()) {
    currentUser = null;
    if (onAuthChange) onAuthChange(null, 'INITIAL_NO_CONFIG');
    return null;
  }

  const client = await getSupabaseClient();
  if (!client) {
    currentUser = null;
    if (onAuthChange) onAuthChange(null, 'OFFLINE_INIT');
    return null;
  }

  try {
    const { data, error } = await client.auth.getSession();
    if (error) {
      currentUser = null;
    } else {
      currentUser = data?.session?.user || null;
    }
  } catch {
    currentUser = null;
  }

  if (authSubscription) {
    authSubscription.unsubscribe();
  }

  let initialDelivered = false;

  const { data: subData } = client.auth.onAuthStateChange((event, session) => {
    const prevUser = currentUser;
    currentUser = session?.user || null;

    if (event === 'PASSWORD_RECOVERY') {
      if (onPasswordRecovery) onPasswordRecovery();
      return;
    }

    if (event === 'INITIAL_SESSION') {
      if (initialDelivered) return;
      initialDelivered = true;
    }

    if (event === 'SIGNED_OUT') {
      const wasLogged = Boolean(prevUser);
      const wasManual = intentionalSignOut;
      intentionalSignOut = false;

      if (wasLogged && !wasManual && onSessionExpired) {
        onSessionExpired();
      }
    }

    if (onAuthChange) {
      onAuthChange(currentUser, event);
    }
  });

  authSubscription = subData?.subscription || null;

  if (!initialDelivered && onAuthChange) {
    initialDelivered = true;
    onAuthChange(currentUser, 'INITIAL_SESSION');
  }

  return currentUser;
}

export async function signInWithEmail(email, password) {
  const client = await getSupabaseClient();
  if (!client) {
    throw new Error('Configure o Supabase em config.js ou conecte-se à internet para entrar.');
  }
  const { data, error } = await client.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error) {
    throw new Error(translateAuthError(error));
  }
  currentUser = data.user;
  return data;
}

export async function signUpWithEmail(email, password) {
  const client = await getSupabaseClient();
  if (!client) {
    throw new Error('Configure o Supabase em config.js ou conecte-se à internet para criar conta.');
  }
  const redirectTo = `${window.location.origin}${window.location.pathname}`;
  const { data, error } = await client.auth.signUp({
    email: email.trim(),
    password,
    options: { emailRedirectTo: redirectTo },
  });
  if (error) {
    throw new Error(translateAuthError(error));
  }
  currentUser = data.user || null;
  return data;
}

export async function sendPasswordReset(email) {
  const client = await getSupabaseClient();
  if (!client) {
    throw new Error('Configure o Supabase em config.js ou conecte-se à internet para recuperar a senha.');
  }
  const redirectTo = `${window.location.origin}${window.location.pathname}`;
  const { error } = await client.auth.resetPasswordForEmail(email.trim(), {
    redirectTo,
  });
  if (error) {
    throw new Error(translateAuthError(error));
  }
}

export async function updateUserPassword(newPassword) {
  const client = await getSupabaseClient();
  if (!client) {
    throw new Error('Sem conexão com o servidor de autenticação.');
  }
  const { error } = await client.auth.updateUser({ password: newPassword });
  if (error) {
    throw new Error(translateAuthError(error));
  }
}

export async function signOutUser() {
  const client = await getSupabaseClient();
  intentionalSignOut = true;
  currentUser = null;
  if (!client) return;
  try {
    await client.auth.signOut();
  } catch {
    // Limpa estado local mesmo offline
    try {
      await client.auth.signOut({ scope: 'local' });
    } catch {
      // Sem efeito
    }
  }
}
