import { MamikosClient } from "./client.js";
import { buildClientOptions } from "./config.js";

const cmd = process.argv[2];
const args = process.argv.slice(3);

const client = new MamikosClient(buildClientOptions());

function arg(flag: string, fallback?: string): string {
  const i = args.indexOf(flag);
  if (i >= 0 && args[i + 1]) return args[i + 1] as string;
  if (fallback !== undefined) return fallback;
  throw new Error(`missing required ${flag}`);
}

function envOr(name: string, fallback?: string): string {
  const v = process.env[name];
  if (v !== undefined && v !== "") return v;
  if (fallback !== undefined) return fallback;
  throw new Error(`missing env ${name}`);
}

function dump(label: string, val: unknown): void {
  process.stdout.write(`\n=== ${label} ===\n`);
  process.stdout.write(typeof val === "string" ? val : JSON.stringify(val, null, 2));
  process.stdout.write("\n");
}

async function main(): Promise<void> {
  switch (cmd) {
    case "register": {
      const r = await client.register({
        name: arg("--name"),
        phone_number: envOr("MAMIKOS_PHONE", arg("--phone", "")),
        password: envOr("MAMIKOS_PASSWORD", arg("--password", "")),
        password_confirmation: envOr("MAMIKOS_PASSWORD", arg("--password", "")),
        email: arg("--email", ""),
      });
      dump("register", r);
      break;
    }
    case "otp-request": {
      const r = await client.otpRequest({
        phone_number: envOr("MAMIKOS_PHONE", arg("--phone", "")),
        scope: arg("--scope", "register-tenant") as "register-tenant" | "login-tenant",
      });
      dump("otp-request", r);
      break;
    }
    case "otp-check": {
      const r = await client.otpCheck({
        phone_number: envOr("MAMIKOS_PHONE", arg("--phone", "")),
        code: envOr("MAMIKOS_OTP_CODE", arg("--code", "")),
        scope: arg("--scope", "register-tenant") as "register-tenant" | "login-tenant",
      });
      dump("otp-check", r);
      break;
    }
    case "login": {
      const r = await client.login({
        phone_number: envOr("MAMIKOS_PHONE", arg("--phone", "")),
        password: envOr("MAMIKOS_PASSWORD", arg("--password", "")),
      });
      dump("login", r);
      break;
    }
    case "logout":
      dump("logout", await client.logout());
      break;
    case "profile":
      dump("profile", await client.profile());
      break;
    case "home":
      dump("home", await client.home());
      break;
    case "suggest":
      dump("suggest", await client.suggest(arg("--keyword")));
      break;
    case "kost": {
      const id = Number(arg("--id"));
      const out = {
        story: await client.storyById(id),
        benefit: await client.kostBenefit(id),
        owner: await client.storiesOwner(id),
        room_spec: await client.kostFacility(id, "room_specification"),
        room_facilities: await client.kostFacility(id, "room_facilities"),
        public_facilities: await client.kostFacility(id, "public_facilities"),
        parking: await client.kostFacility(id, "parking_facilities"),
        bathroom: await client.kostFacility(id, "bathroom_facilities"),
        special_rule: await client.kostSpecialRule(id),
        near_landmark: await client.kostNearLandmark(id),
      };
      dump("kost", out);
      break;
    }
    case "search":
      dump("room", await client.roomBySlug(arg("--slug")));
      break;
    case "book": {
      if (process.argv.includes("--dry-run")) {
        process.stdout.write("dry-run: would call /api/v2/user/draft-booking\n");
        return;
      }
      const r = await client.draftBooking({
        room_id: Number(arg("--room")),
        rent_count_type: arg("--type", "monthly") as "monthly",
        rent_count: Number(arg("--count", "1")),
        checkin_date: arg("--checkin"),
        total_renter: Number(arg("--renter", "1")),
        booking_user: {
          name: arg("--name"),
          phone: envOr("MAMIKOS_PHONE", arg("--phone", "")),
          job: arg("--job", "Karyawan"),
        },
      });
      dump("draft-booking", r);
      break;
    }
    default:
      process.stdout.write(`mamikos-cli usage:
  register        --name <name> [--email <email>]            (uses MAMIKOS_PHONE/PASSWORD)
  otp-request     [--scope register-tenant|login-tenant]
  otp-check       [--scope ...]                              (uses MAMIKOS_OTP_CODE)
  login                                                      (uses MAMIKOS_PHONE/PASSWORD)
  logout
  profile
  home
  suggest         --keyword <query>
  kost            --id <roomId>
  search          --slug <slug>
  book            --room <id> --checkin YYYY-MM-DD --name <full name> [--dry-run]
`);
  }
}

main().catch((e: unknown) => {
  process.stderr.write(`error: ${(e as Error).message}\n`);
  if ((e as { responseText?: string }).responseText) {
    process.stderr.write(`response: ${(e as { responseText?: string }).responseText}\n`);
  }
  process.exit(1);
});
