// Support existing self-hosted environments without overriding an explicit opt-out.
export function httpsListenerSettings(env = process.env) {
  const enabled = env.OSS_HTTPS_ENABLED ?? env.ENABLE_HTTPS;
  const port = env.OSS_HTTPS_PORT ?? env.SSL_PORT;
  return {
    enabled: String(enabled).toLowerCase() === 'true' || enabled === '1',
    port: Number.parseInt(port || '', 10) || 8443,
  };
}
