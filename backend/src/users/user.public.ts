export interface PublicUser {
  publicId: string;
  name: string;
  email: string;
}

export function toPublicUser(user: {
  publicId: string;
  name: string;
  email: string;
}): PublicUser {
  return {
    publicId: user.publicId,
    name: user.name,
    email: user.email,
  };
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
