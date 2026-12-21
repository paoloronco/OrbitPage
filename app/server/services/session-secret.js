// Preserve the original value across upgrades, including for encrypted settings.
export function sessionSecret(env = process.env) {
  return env.OSS_JWT_SECRET || env.JWT_SECRET;
}
