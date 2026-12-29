import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';

interface ErrorResponseBody {
  statusCode: number;
  message: string | string[];
  error: string;
  path: string;
  timestamp: string;
}

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<Request>();
    const body = this.toResponseBody(exception, request.originalUrl);

    if (body.statusCode >= 500) {
      this.logger.error(
        exception instanceof Error ? exception.message : 'Unexpected error',
      );
    }

    response.status(body.statusCode).json(body);
  }

  private toResponseBody(exception: unknown, path: string): ErrorResponseBody {
    const timestamp = new Date().toISOString();

    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      const payload = exception.getResponse();

      if (typeof payload === 'string') {
        return {
          statusCode,
          message: payload,
          error: exception.name,
          path,
          timestamp,
        };
      }

      if (this.isExceptionPayload(payload)) {
        return {
          statusCode,
          message: payload.message ?? exception.message,
          error: payload.error ?? exception.name,
          path,
          timestamp,
        };
      }
    }

    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Internal server error',
      error: 'Internal Server Error',
      path,
      timestamp,
    };
  }

  private isExceptionPayload(
    payload: object,
  ): payload is { message?: string | string[]; error?: string } {
    return 'message' in payload || 'error' in payload;
  }
}
