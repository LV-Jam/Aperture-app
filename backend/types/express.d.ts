declare global {
  namespace Express {
    interface User {
      id: string;
      email: string;
      name: string;
      handle: string;
      avatarUri: string | null;
      avatarColor: string;
      bio: string;
      level: "Learner" | "Hobbyist" | "Pro";
      gear: string;
    }

    interface Request {
      user?: User;
      tokenJti?: string;
      tokenExpiresAt?: Date;
    }
  }
}

export {};
