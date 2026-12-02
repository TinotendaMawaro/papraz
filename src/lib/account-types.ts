// Pure types shared by server and client (no server-only imports).
export type Role = "MANAGER" | "CEO" | "VIEWER";

export type AccountUser = {
  id: string;
  email: string;
  name: string | null;
  role: Role;
  phone: string | null;
  jobTitle: string | null;
  avatar: string | null;
  acceptedTerms: boolean;
  tourDone: boolean;
};

export type Company = {
  id: string;
  name: string;
  ownerName: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  country: string | null;
  currency: string;
  logo: string | null;
};

export type Subscription = {
  status: "trial" | "active" | "expired" | "canceled";
  trialEndsAt: string | null;
  renewsAt: string | null;
  active: boolean;
  daysLeft: number | null;
};

export type TeamMember = { id: string; email: string; name: string | null; role: Role };

export type Account = {
  user: AccountUser;
  company: Company;
  subscription: Subscription;
  team: TeamMember[];
};

export const PRICE_USD = 4;
export const TRIAL_DAYS = 14;
