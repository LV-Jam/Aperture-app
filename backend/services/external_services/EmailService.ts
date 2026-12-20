import nodemailer, { type Transporter } from "nodemailer";
import { Environment } from "../../configuration/Environment.js";

export type OtpEmailPurpose = "sign-in" | "password-reset";

export class EmailService {
  private readonly mailer: Transporter;

  constructor(
    mailer: Transporter = nodemailer.createTransport({
      host: Environment.SMTP_HOST,
      port: Environment.SMTP_PORT,
      secure: false,
    }),
  ) {
    this.mailer = mailer;
  }

  async sendOtp(email: string, code: string, purpose: OtpEmailPurpose): Promise<void> {
    const reset = purpose === "password-reset";
    await this.mailer.sendMail({
      from: Environment.SMTP_FROM,
      to: email,
      subject: reset ? "Reset your Aperture password" : "Your Aperture sign-in code",
      text: `Your ${reset ? "password reset" : "sign-in"} code is ${code}. It expires in ${Environment.OTP_TTL_SECONDS} seconds.`,
    });
  }
}
