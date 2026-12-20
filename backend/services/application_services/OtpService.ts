import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { Environment } from "../../configuration/Environment.js";

const OTP_ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const OTP_LENGTH = 6;
const MAX_ACCEPTED_RANDOM_BYTE = Math.floor(256 / OTP_ALPHABET.length) * OTP_ALPHABET.length;

export interface IssuedOtp {
  code: string;
  codeHash: string;
  expiresAt: Date;
}

export class OtpService {
  issueOtp(): IssuedOtp {
    const code = this.generateCode();
    const expiresAt = new Date(Date.now() + Environment.OTP_TTL_SECONDS * 1000);

    return {
      code,
      codeHash: this.hashCode(code),
      expiresAt,
    };
  }

  hashCode(code: string): string {
    return createHmac("sha256", Environment.OTP_HMAC_SECRET)
      .update(code, "utf8")
      .digest("hex");
  }

  verifyCode(code: string, expectedHash: string): boolean {
    if (!new RegExp(`^[A-Za-z0-9]{${OTP_LENGTH}}$`).test(code) ||
      !/^[a-f\d]{64}$/i.test(expectedHash)) {
      return false;
    }

    const actualDigest = Buffer.from(this.hashCode(code), "hex");
    const expectedDigest = Buffer.from(expectedHash, "hex");

    return timingSafeEqual(actualDigest, expectedDigest);
  }

  private generateCode(): string {
    let code = "";

    while (code.length < OTP_LENGTH) {
      for (const byte of randomBytes(16)) {
        if (byte < MAX_ACCEPTED_RANDOM_BYTE) {
          code += OTP_ALPHABET[byte % OTP_ALPHABET.length];
        }

        if (code.length === OTP_LENGTH) {
          break;
        }
      }
    }

    return code;
  }
}
