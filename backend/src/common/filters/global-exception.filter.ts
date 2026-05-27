import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger
} from '@nestjs/common';
import { Request, Response } from 'express';

interface ValidationError {
  property: string;
  constraints?: Record<string, string>;
  children?: ValidationError[];
}

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Internal server error';
    let errors: Record<string, string[]> | undefined;

    if (
      exception instanceof HttpException
    ) {
      status = exception.getStatus();
      message = exception.message;

      // Handle validation errors from class-validator
      const exceptionResponse = exception.getResponse();
      if (
        typeof exceptionResponse === 'object' &&
        exceptionResponse !== null &&
        'message' in exceptionResponse
      ) {
        const msg = (exceptionResponse as any).message;
        if (Array.isArray(msg) && msg.length > 0 && msg[0].constraints) {
          // Format validation errors
          errors = this.formatValidationErrors(msg as ValidationError[]);
        }
      }
    } else if (exception instanceof Error) {
      message = exception.message;
    }

    // Log with sanitized data — no PII, no request body
    this.logger.error({
      statusCode: status,
      method: request.method,
      path: request.path,
      error: message,
      stack: exception instanceof Error ? exception.stack : undefined,
    });

    const responsePayload: any = {
      statusCode: status,
      message: status >= 500 ? 'Internal server error' : message,
      timestamp: new Date().toISOString(),
    };

    if (errors) {
      responsePayload.errors = errors;
    }

    response.status(status).json(responsePayload);
  }

  private formatValidationErrors(
    errors: ValidationError[],
  ): Record<string, string[]> {
    const formatted: Record<string, string[]> = {};

    for (const error of errors) {
      if (error.constraints) {
        formatted[error.property] = Object.values(error.constraints);
      }
      if (error.children && error.children.length > 0) {
        const nestedErrors = this.formatValidationErrors(error.children);
        for (const [key, value] of Object.entries(nestedErrors)) {
          formatted[`${error.property}.${key}`] = value;
        }
      }
    }

    return formatted;
  }
}
