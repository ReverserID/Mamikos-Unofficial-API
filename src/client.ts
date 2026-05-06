import { request } from "undici";
import { unwrap, wrap } from "./crypto.js";
import {
  ApiError,
  type ClientOptions,
  type DraftBookingInput,
  type LoginRequest,
  type OtpCheckInput,
  type OtpRequestInput,
  type RegisterRequest,
  type SessionState,
  type SuggestionResponse,
} from "./types.js";

interface CallOptions {
  method: "GET" | "POST" | "PUT" | "DELETE" | "PATCH";
  path: string;
  body?: object;
  authenticated?: boolean;
  rawResponse?: boolean;
}

export class MamikosClient {
  readonly opts: ClientOptions;
  readonly session: SessionState;

  constructor(opts: ClientOptions) {
    this.opts = opts;
    this.session = opts.session;
  }

  // ─── auth ──────────────────────────────────────────────────────────────
  async register(input: RegisterRequest): Promise<unknown> {
    return this.call({ method: "POST", path: "/api/v2/auth/tenant/register?v=2", body: input });
  }

  async otpRequest(input: OtpRequestInput): Promise<unknown> {
    return this.call({ method: "POST", path: "/api/v2/auth/code/request", body: input });
  }

  async otpCheck(input: OtpCheckInput): Promise<unknown> {
    return this.call({ method: "POST", path: "/api/v2/auth/code/check", body: input });
  }

  async login(input: LoginRequest): Promise<unknown> {
    const res = (await this.call({
      method: "POST",
      path: "/api/v2/auth/tenant/login",
      body: input,
    })) as { user?: { id?: number | string }; token?: string; data?: unknown };

    const userId =
      typeof res?.user?.id !== "undefined" ? String(res.user.id) : this.session.userId;
    const token = typeof res?.token === "string" ? res.token : this.session.token;
    if (userId) this.session.userId = userId;
    if (token) this.session.token = token;
    return res;
  }

  async logout(): Promise<unknown> {
    const out = await this.call({
      method: "POST",
      path: "/api/v2/auth/logout",
      body: {},
      authenticated: true,
    });
    this.session.userId = null;
    this.session.token = null;
    return out;
  }

  async deviceTokenRefresh(): Promise<unknown> {
    return this.call({
      method: "POST",
      path: "/api/v3/device-token/refresh",
      body: {},
      authenticated: true,
    });
  }

  // ─── profile / shortcuts ───────────────────────────────────────────────
  async profile(): Promise<unknown> {
    return this.call({ method: "GET", path: "/api/v2/user/profile", authenticated: true });
  }

  async editForm(): Promise<unknown> {
    return this.call({ method: "GET", path: "/api/v2/user/edit", authenticated: true });
  }

  async updateProfile(payload: object): Promise<unknown> {
    return this.call({
      method: "POST",
      path: "/api/v2/user/update",
      body: payload,
      authenticated: true,
    });
  }

  async notificationCounter(): Promise<unknown> {
    return this.call({ method: "GET", path: "/api/v2/notifications/counter", authenticated: true });
  }

  async voucherCount(): Promise<unknown> {
    return this.call({ method: "GET", path: "/api/v2/user/voucher/count", authenticated: true });
  }

  async tierStatus(): Promise<unknown> {
    return this.call({ method: "GET", path: "/api/v3/user/tier/status", authenticated: true });
  }

  async pointTotal(): Promise<unknown> {
    return this.call({ method: "GET", path: "/api/v2/user/point/total", authenticated: true });
  }

  async appVersion(): Promise<unknown> {
    return this.call({
      method: "GET",
      path: `/api/v2/app/version?app_version_code=${this.opts.appVersionCode}&v=2`,
    });
  }

  async agreement(type = "tenant_privacy_policy"): Promise<unknown> {
    return this.call({
      method: "GET",
      path: `/api/v3/user/agreement?type=${encodeURIComponent(type)}`,
    });
  }

  async home(): Promise<unknown> {
    return this.call({ method: "GET", path: "/api/v2/home" });
  }

  async homeShortcut(): Promise<unknown> {
    return this.call({
      method: "GET",
      path: "/api/v2/user/booking/home-shortcut",
      authenticated: true,
    });
  }

  async contractShortcut(): Promise<unknown> {
    return this.call({
      method: "GET",
      path: "/api/v2/user/contract-submission/shortcut",
      authenticated: true,
    });
  }

  async flashSale(): Promise<unknown> {
    return this.call({ method: "GET", path: "/api/v2/flash-sale/running" });
  }

  async campusAreas(top = true): Promise<unknown> {
    return this.call({ method: "GET", path: `/api/v2/area/campus?top=${top}` });
  }

  async homepageVersion(): Promise<unknown> {
    return this.call({ method: "GET", path: "/api/v3/homepage/version/latest" });
  }

  async trackerSession(): Promise<unknown> {
    return this.call({
      method: "GET",
      path: "/api/v3/tracker-session/active",
      authenticated: true,
    });
  }

  // ─── search / discovery ────────────────────────────────────────────────
  async suggest(keyword: string): Promise<SuggestionResponse> {
    return (await this.call({
      method: "GET",
      path: `/api/v3/suggestion?keyword=${encodeURIComponent(keyword)}`,
    })) as SuggestionResponse;
  }

  async suggestPrime(keyword: string): Promise<unknown> {
    return this.call({
      method: "GET",
      path: `/api/v3/suggestion/prime?keyword=${encodeURIComponent(keyword)}`,
    });
  }

  async storiesList(query: string, withThematicBadge = false): Promise<unknown> {
    const path = withThematicBadge
      ? `/api/v2/stories/list?with_thematic_badge=true`
      : `/api/v2/stories/list?query=${encodeURIComponent(query)}`;
    return this.call({ method: "POST", path, body: {} });
  }

  async roomBySlug(slug: string, query?: string): Promise<unknown> {
    const q = query ? `?query=${encodeURIComponent(query)}` : "";
    return this.call({ method: "GET", path: `/api/v2/room/${slug}${q}` });
  }

  async storyById(roomId: number, query?: string): Promise<unknown> {
    const q = query ? `?query=${encodeURIComponent(query)}` : "";
    return this.call({ method: "GET", path: `/api/v2/stories/${roomId}${q}` });
  }

  async storiesMeta(roomId: number, tenantId = 0): Promise<unknown> {
    return this.call({
      method: "GET",
      path: `/api/v2/stories/meta/${roomId}?v=2&tenant_id=${tenantId}`,
    });
  }

  async storiesLocation(locationId: number): Promise<unknown> {
    return this.call({ method: "GET", path: `/api/v2/stories/location/${locationId}` });
  }

  async storiesGallery(roomId: number): Promise<unknown> {
    return this.call({ method: "GET", path: `/api/v2/stories/${roomId}/gallery` });
  }

  async storiesOwner(roomId: number): Promise<unknown> {
    return this.call({ method: "GET", path: `/api/v2/stories/${roomId}/owner` });
  }

  async storiesRules(roomId: number): Promise<unknown> {
    return this.call({ method: "GET", path: `/api/v2/stories/${roomId}/rules` });
  }

  async storiesRecommendation(roomId: number): Promise<unknown> {
    return this.call({ method: "GET", path: `/api/v2/stories/${roomId}/recommendation` });
  }

  async storyView(roomId: number): Promise<unknown> {
    return this.call({ method: "POST", path: `/api/v2/stories/${roomId}/view`, body: {} });
  }

  async storyCall(roomId: number): Promise<unknown> {
    return this.call({
      method: "POST",
      path: `/api/v2/stories/${roomId}/call`,
      body: {},
      authenticated: true,
    });
  }

  async storyCallReply(roomId: number, payload: object = {}): Promise<unknown> {
    return this.call({
      method: "POST",
      path: `/api/v2/stories/${roomId}/call/reply`,
      body: payload,
      authenticated: true,
    });
  }

  // ─── kost detail facets ────────────────────────────────────────────────
  async kostBenefit(roomId: number): Promise<unknown> {
    return this.call({ method: "GET", path: `/api/v3/kost/${roomId}/benefit` });
  }

  async kostFacility(
    roomId: number,
    facet:
      | "room_specification"
      | "room_facilities"
      | "public_facilities"
      | "parking_facilities"
      | "bathroom_facilities",
  ): Promise<unknown> {
    return this.call({ method: "GET", path: `/api/v3/kost/${roomId}/facility/${facet}` });
  }

  async kostSpecialRule(roomId: number): Promise<unknown> {
    return this.call({ method: "GET", path: `/api/v3/kost/${roomId}/special-rule` });
  }

  async kostNearLandmark(roomId: number, sort = "PRIORITY", limitEachType = true): Promise<unknown> {
    return this.call({
      method: "GET",
      path: `/api/v3/room/${roomId}/near-landmark?sort=${sort}&limit_each_type=${limitEachType}`,
    });
  }

  async kostOwnerLastSeen(roomId: number): Promise<unknown> {
    return this.call({ method: "GET", path: `/api/v3/room/${roomId}/owner/last-seen` });
  }

  async propertyKostList(propertyId: number, currentKost: number, limit = 9, offset = 0): Promise<unknown> {
    return this.call({
      method: "GET",
      path: `/api/v3/property/${propertyId}/kost?current_kost=${currentKost}&limit=${limit}&offset=${offset}`,
    });
  }

  // ─── booking / ajukan sewa ─────────────────────────────────────────────
  async bookingDetailRoom(roomId: number): Promise<unknown> {
    return this.call({
      method: "GET",
      path: `/api/v2/user/booking/detail-room/${roomId}`,
      authenticated: true,
    });
  }

  async bookingDraftPrice(roomId: number): Promise<unknown> {
    return this.call({
      method: "GET",
      path: `/api/v2/user/booking/draft-price/${roomId}`,
      authenticated: true,
    });
  }

  async bookingAdditionalFees(roomId: number, limit = 100): Promise<unknown> {
    return this.call({
      method: "GET",
      path: `/api/v3/room/${roomId}/additional-fees?limit=${limit}`,
      authenticated: true,
    });
  }

  async bookingEstimateCheckout(payload: {
    room_id: number;
    rent_count_type: string;
    rent_count: number;
    checkin_date: string;
  }): Promise<unknown> {
    return this.call({
      method: "POST",
      path: "/api/v2/user/booking/estimate-checkout",
      body: payload,
      authenticated: true,
    });
  }

  /** Submit "ajukan sewa" — creates a draft booking the owner must approve. */
  async draftBooking(input: DraftBookingInput): Promise<unknown> {
    return this.call({
      method: "POST",
      path: "/api/v2/user/draft-booking",
      body: input,
      authenticated: true,
    });
  }

  // ─── core request pipeline ─────────────────────────────────────────────
  private async call<T = unknown>(opt: CallOptions): Promise<T> {
    const url = this.opts.baseUrl + opt.path;
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const bodyString = opt.body !== undefined ? wrap(this.opts.cipher, opt.body) : "";

    const headers: Record<string, string> = {
      "user-agent": this.opts.userAgent,
      "x-git-time": timestamp,
      "x-git-pf": this.opts.appPlatform,
      accept: "application/json",
      "accept-encoding": "gzip",
    };
    if (opt.body !== undefined) headers["content-type"] = "application/json";

    if (opt.authenticated) {
      if (!this.session.userId || !this.session.token) {
        throw new Error(`call: ${opt.path} requires login (no session token)`);
      }
      if (!this.opts.signer.enabled) {
        throw new Error(
          `call: ${opt.path} requires signed Authorization but signer is disabled. Set MAMIKOS_HMAC_SECRET.`,
        );
      }
      const sig = this.opts.signer.sign({
        method: opt.method,
        pathWithQuery: opt.path,
        timestamp,
        body: bodyString,
        secret: "",
      });
      headers["authorization"] = `GIT ${sig}:${this.session.userId}.${this.session.token}`;
    }

    const res = await request(url, {
      method: opt.method,
      headers,
      body: opt.body !== undefined ? bodyString : undefined,
    });

    const text = await res.body.text();
    if (res.statusCode >= 400) {
      throw new ApiError(
        `HTTP ${res.statusCode} ${opt.method} ${opt.path}`,
        res.statusCode,
        opt.path,
        text,
      );
    }
    if (opt.rawResponse) return text as unknown as T;
    return unwrap<T>(this.opts.cipher, text);
  }
}
