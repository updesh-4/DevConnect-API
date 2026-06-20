/** Lightweight typed errors so REST and GraphQL can map them consistently. */
export class AppError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

export class NotFoundError extends AppError {
  constructor(msg = 'Not found') { super(msg, 404); }
}

export class AuthError extends AppError {
  constructor(msg = 'Unauthorized') { super(msg, 401); }
}

export class ValidationError extends AppError {
  constructor(msg = 'Invalid input') { super(msg, 422); }
}
