export interface ClientOptions {
  baseUrl: string;
  userAgent: string;
  appVersionCode: string;
  appPlatform: string;
  cipher: BodyCipher;
  signer: RequestSigner;
  session: SessionState;
}

export interface SessionState {
  userId: string | null;
  token: string | null;
}

export interface BodyCipher {
  encrypt(plaintext: string): string;
  decrypt(ciphertext: string): string;
  enabled: boolean;
}

export interface RequestSigner {
  sign(input: SignInput): string;
  enabled: boolean;
}

export interface SignInput {
  method: string;
  pathWithQuery: string;
  timestamp: string;
  body: string;
  secret: string;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly path: string,
    public readonly responseText: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export interface Envelope<T = unknown> {
  status?: boolean;
  data?: T;
  meta?: unknown;
  message?: string;
}

export interface RegisterRequest {
  name: string;
  phone_number: string;
  password: string;
  password_confirmation: string;
  email?: string;
  gender?: 0 | 1 | 2;
  user_type?: "tenant";
}

export interface LoginRequest {
  phone_number: string;
  password: string;
  user_role?: "tenant";
  scope?: "tenant";
}

export interface OtpRequestInput {
  phone_number: string;
  identifier_type?: "phone" | "email";
  scope?: "register-tenant" | "login-tenant";
}

export interface OtpCheckInput {
  phone_number: string;
  code: string;
  scope?: "register-tenant" | "login-tenant";
}

export interface DraftBookingInput {
  room_id: number;
  rent_count_type: "monthly" | "weekly" | "daily" | "yearly";
  rent_count: number;
  checkin_date: string;
  total_renter: number;
  booking_user: {
    name: string;
    phone: string;
    job: string;
  };
}

export interface SuggestionResponse {
  suggestion: {
    areas: Array<{
      title: string;
      area: string;
      latitude: number;
      longitude: number;
      place_id: string;
      geocode_id?: number;
      type?: string;
      boundingbox?: [[number, number], [number, number]];
    }>;
    landings: Array<{
      title: string;
      slug: string;
      tags: string[];
    }>;
    room_types: Array<{
      id: number;
      title: string;
      slug: string;
    }>;
  };
}
