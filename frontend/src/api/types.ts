export interface ApiErrorBody {
  statusCode: number;
  message: string | string[];
  error: string;
  path?: string;
  timestamp?: string;
}

export class ApiError extends Error {
  readonly statusCode: number;
  readonly error: string;
  readonly path?: string;
  readonly timestamp?: string;
  readonly details: string | string[];

  constructor(body: ApiErrorBody) {
    const message = Array.isArray(body.message)
      ? body.message.join('; ')
      : body.message;

    super(message);
    this.name = 'ApiError';
    this.statusCode = body.statusCode;
    this.error = body.error;
    this.path = body.path;
    this.timestamp = body.timestamp;
    this.details = body.message;
  }
}
