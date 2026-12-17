import { post } from './api.js';

const toBytes = (text) =>
  Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (character) => character.charCodeAt(0));

const toText = (buffer) =>
  btoa(String.fromCharCode(...new Uint8Array(buffer)))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');

/** Turns the browser's "cancelled or timed out" error into something readable. */
async function ask(request) {
  try {
    return await request;
  } catch (error) {
    if (error.name === 'NotAllowedError') throw new Error('The passkey request was closed. Try again when you’re ready.');
    throw error;
  }
}

const describe = (credential, response) => ({
  id: credential.id,
  rawId: credential.id,
  type: credential.type,
  clientExtensionResults: credential.getClientExtensionResults(),
  response: { clientDataJSON: toText(credential.response.clientDataJSON), ...response },
});

/** Creates a passkey and returns the new recovery code. `code` is { setupCode } or { recoveryCode }. */
export async function createPasskey(code) {
  const options = await post('auth/register-options', code);
  const credential = await ask(
    navigator.credentials.create({
      publicKey: {
        ...options,
        challenge: toBytes(options.challenge),
        user: { ...options.user, id: toBytes(options.user.id) },
        excludeCredentials: [],
      },
    }),
  );
  const { response } = credential;
  const result = await post('auth/register-verify', {
    response: describe(credential, {
      attestationObject: toText(response.attestationObject),
      transports: response.getTransports?.() ?? [],
    }),
  });
  return result.recoveryCode;
}

export async function logIn() {
  const options = await post('auth/login-options');
  const credential = await ask(
    navigator.credentials.get({
      publicKey: { ...options, challenge: toBytes(options.challenge), allowCredentials: [] },
    }),
  );
  const { response } = credential;
  await post('auth/login-verify', {
    response: describe(credential, {
      authenticatorData: toText(response.authenticatorData),
      signature: toText(response.signature),
      userHandle: response.userHandle ? toText(response.userHandle) : undefined,
    }),
  });
}
