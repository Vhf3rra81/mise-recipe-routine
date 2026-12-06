/** Usernames: 3–30 letters, digits, dot, dash or underscore; compared case-insensitively. */
export const usernamePattern = /^[\p{L}\p{N}._-]{3,30}$/u;
export const isEmailLogin = (login: string) => login.includes("@");