export type RuntimeStatus = {
  databaseConfigured: boolean;
  googleAuthConfigured: boolean;
  nextAuthConfigured: boolean;
  resendConfigured: boolean;
  stripeConfigured: boolean;
  localWorkspaceMode: boolean;
};

export function getRuntimeStatus(): RuntimeStatus {
  const databaseConfigured = Boolean(process.env.DATABASE_URL);
  const googleAuthConfigured = Boolean(
    process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET,
  );
  const nextAuthConfigured = Boolean(process.env.NEXTAUTH_URL && process.env.NEXTAUTH_SECRET);
  const resendConfigured = Boolean(process.env.RESEND_API_KEY);
  const stripeConfigured = Boolean(
    process.env.STRIPE_SECRET_KEY && process.env.STRIPE_WEBHOOK_SECRET,
  );
  const localWorkspaceMode =
    process.env.NODE_ENV !== "production" &&
    (!databaseConfigured || !googleAuthConfigured || !nextAuthConfigured);

  return {
    databaseConfigured,
    googleAuthConfigured,
    nextAuthConfigured,
    resendConfigured,
    stripeConfigured,
    localWorkspaceMode,
  };
}
