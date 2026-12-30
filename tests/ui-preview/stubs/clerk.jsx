// Preview-only stand-in for @clerk/nextjs. Never bundled into the Next.js app.
// One function for the page's lifetime, like Clerk's: effects that depend on
// getToken would otherwise re-run (and refetch) on every render.
const getToken = async () => "preview-token";
export function useAuth() {
  return { isLoaded: true, isSignedIn: true, userId: "preview", getToken };
}
export function useUser() {
  return {
    isLoaded: true,
    isSignedIn: true,
    user: {
      fullName: "Ibrahim",
      firstName: "Ibrahim",
      imageUrl: null,
      publicMetadata: {},
      primaryEmailAddress: { emailAddress: "ibrahim@gdg-q.com" },
    },
  };
}
export function useClerk() {
  return { openUserProfile() {}, signOut: async () => {} };
}
export function SignIn() {
  return <div>Sign in</div>;
}
export function SignOutButton({ children }) {
  return children ?? <button type="button">Sign out</button>;
}
export function ClerkProvider({ children }) {
  return children;
}
export function AuthenticateWithRedirectCallback() {
  return null;
}
export function useSignIn() {
  return { isLoaded: true, signIn: {}, setActive: async () => {} };
}
