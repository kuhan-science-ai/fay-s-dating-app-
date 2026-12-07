/**
 * Authentication & Verification Integration Points (Mocked for UI/Architecture Phase)
 *
 * NOTE: Sign-in and registration are intentionally NOT implemented yet.
 * This bridge provides clean integration points for future backend auth
 * while keeping General and SPL tokens/identities strictly separated.
 */

export interface AuthIntegrationBridge {
  /** Future: returns JWT/session token for General Sandbox */
  getGeneralSessionToken(): string | null;
  /** Future: returns blind/unlinkable anonymous token for SPL Sandbox */
  getSplAnonymousToken(): string | null;
  /** Whether the current user has completed IISER institutional verification */
  isIiserMemberVerified(): boolean;
  /** Whether the current user has completed 18+ adult verification for SPL dating */
  isAdultVerified18Plus(): boolean;
}

export const mockAuthBridge: AuthIntegrationBridge = {
  getGeneralSessionToken: () => 'mock_general_session_placeholder',
  getSplAnonymousToken: () => 'mock_spl_blind_token_placeholder',
  isIiserMemberVerified: () => true,
  // Set to true in mock so 18+ gated SPL dating UI can be previewed,
  // with an explicit 18+ verification gate banner/toggle in SPL Settings.
  isAdultVerified18Plus: () => true,
};
